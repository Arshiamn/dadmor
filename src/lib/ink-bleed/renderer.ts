/**
 * WebGL2 renderer for the ink-bleed transition — ported from the reference
 * (gl/renderer.ts), adapted to dadmor in three ways:
 *
 * 1. No freeze/composite framebuffers. The reference freezes the on-screen
 *    frame when a toggle lands mid-spread; dadmor's v34 discipline instead
 *    QUEUES a mid-morph click and runs it after the morph settles, so the
 *    renderer is never asked to interrupt a spread. The orchestrator only
 *    ever starts a morph from a settled state.
 * 2. Viewport snapshots, not full-document ones. The sampler offsets are
 *    the scroll delta since the snapshot was taken (so a scroll mid-morph
 *    keeps the texture glued to the page for the overlapping region; the
 *    newly revealed strip clamps to the texture edge — Lenis is stopped
 *    during the morph, so this is a backstop, not the normal path).
 * 3. Violet pigment rim (RIM_COLOR in params.ts) instead of the reference's
 *    black/white rim.
 *
 * Everything else — context attributes, the noise texture, the two theme
 * textures, the per-frame uniform upload, context-loss handling — is the
 * reference's, unchanged.
 */
import type { Snapshot } from './capture';
import type { Theme } from './capture';
import { createProgram, type Program } from './program';
import { createNoiseTexture } from './noiseTexture';
import { inkParams, RIM_COLOR } from './params';
import { FULLSCREEN_VERT, INK_FRAG } from './shaders';

interface ThemeTexture {
  texture: WebGLTexture;
  width: number;
  height: number;
  scale: number;
  key: string;
  /** Page scroll (CSS px) at the moment the snapshot was taken. */
  scrollX: number;
  scrollY: number;
}

export interface InkFrame {
  from: Theme;
  to: Theme;
  /** Click point, CSS px relative to the viewport. */
  center: { x: number; y: number };
  /** Eased 0..1. */
  progress: number;
  /** Base radius, CSS px. */
  radius: number;
  /** Uniform extra reach used to finish off lagging corners, CSS px. */
  cleanup: number;
  /** Distance from the click to the farthest viewport corner, CSS px. */
  maxDist: number;
  /** Seconds since the click (already slow-mo scaled). */
  time: number;
  /** Per-click randomness. */
  seed: { x: number; y: number; angle: number };
}

interface Sampler {
  texture: WebGLTexture;
  width: number;
  height: number;
  /** Texture px per canvas device px. */
  ratio: number;
  /** Texture px added after scaling (scroll delta), whole texels. */
  offsetX: number;
  offsetY: number;
  /** Framebuffer-rendered textures are bottom-up; snapshots never are. */
  flipY: boolean;
}

/** Owns the overlay canvas, the WebGL2 context and the snapshot textures. */
export class InkRenderer {
  readonly canvas: HTMLCanvasElement;
  readonly maxTextureSize: number;

  private gl: WebGL2RenderingContext;
  private program!: Program;
  private vao!: WebGLVertexArrayObject;
  private noise!: WebGLTexture;
  private textures = new Map<Theme, ThemeTexture>();
  private canvasScale = 1;
  private lost = false;

  /** Returns null when WebGL2 is unavailable. */
  static create(canvas: HTMLCanvasElement): InkRenderer | null {
    const gl = canvas.getContext('webgl2', {
      alpha: false, // opaque: CSS opacity fades it straight onto the live DOM
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: 'high-performance',
    });
    if (!gl) return null;
    try {
      return new InkRenderer(canvas, gl);
    } catch (err) {
      console.error(err);
      return null;
    }
  }

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.gl = gl;
    this.maxTextureSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    this.init();
  }

  private init(): void {
    const gl = this.gl;
    this.program = createProgram(gl, FULLSCREEN_VERT, INK_FRAG);
    const vao = gl.createVertexArray();
    if (!vao) throw new Error('createVertexArray failed');
    this.vao = vao;
    this.noise = createNoiseTexture(gl);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  }

  /** Context loss/restore hooks. `onRestored` should re-upload snapshots. */
  watchContext(onLost: () => void, onRestored: () => void): void {
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.lost = true;
      this.textures.clear();
      onLost();
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.lost = false;
      this.init();
      onRestored();
    });
  }

  get isLost(): boolean {
    return this.lost;
  }

  /** Sizes the backing store to the overlay's CSS box at the given DPR. */
  resize(scale: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width * scale));
    const h = Math.max(1, Math.round(rect.height * scale));
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
    this.canvasScale = rect.width > 0 ? w / rect.width : scale;
  }

  upload(snapshot: Snapshot): void {
    if (this.lost) return;
    const gl = this.gl;
    let entry = this.textures.get(snapshot.theme);
    if (!entry) {
      entry = { texture: this.createTexture(), width: 0, height: 0, scale: 0, key: '', scrollX: 0, scrollY: 0 };
      this.textures.set(snapshot.theme, entry);
    }
    gl.bindTexture(gl.TEXTURE_2D, entry.texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, snapshot.canvas);
    entry.width = snapshot.canvas.width;
    entry.height = snapshot.canvas.height;
    entry.scale = snapshot.scale;
    entry.key = snapshot.key;
    entry.scrollX = snapshot.scrollX;
    entry.scrollY = snapshot.scrollY;
  }

  /** True when a snapshot for `theme` exists and matches the current layout + scroll. */
  hasValid(theme: Theme, key: string): boolean {
    return !this.lost && this.textures.get(theme)?.key === key;
  }

  draw(frame: InkFrame): void {
    if (this.lost) return;
    this.render(frame);
  }

  // ---------- internals ----------

  private createTexture(): WebGLTexture {
    const gl = this.gl;
    const texture = gl.createTexture();
    if (!texture) throw new Error('createTexture failed');
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  private sampler(source: Theme): Sampler | null {
    const t = this.textures.get(source);
    if (!t) return null;
    // Viewport snapshot: shift the sampling window by the scroll delta
    // since capture, so the texture stays glued to the page.
    return {
      texture: t.texture,
      width: t.width,
      height: t.height,
      ratio: t.scale / this.canvasScale,
      offsetX: Math.floor((window.scrollX - t.scrollX) * t.scale + 0.5),
      offsetY: Math.floor((window.scrollY - t.scrollY) * t.scale + 0.5),
      flipY: false,
    };
  }

  private render(frame: InkFrame): boolean {
    const from = this.sampler(frame.from);
    const to = this.sampler(frame.to);
    if (!from || !to) return false;

    const gl = this.gl;
    const { program, uniform } = this.program;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(program);
    gl.bindVertexArray(this.vao);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, to.texture);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.noise);

    gl.uniform1i(uniform('uFrom'), 0);
    gl.uniform1i(uniform('uTo'), 1);
    gl.uniform1i(uniform('uNoise'), 2);
    gl.uniform2f(uniform('uFromSize'), from.width, from.height);
    gl.uniform2f(uniform('uToSize'), to.width, to.height);
    gl.uniform4f(uniform('uFromMap'), from.ratio, from.offsetX, from.offsetY, from.flipY ? 1 : 0);
    gl.uniform4f(uniform('uToMap'), to.ratio, to.offsetX, to.offsetY, to.flipY ? 1 : 0);
    gl.uniform1f(uniform('uCanvasScale'), this.canvasScale);
    gl.uniform2f(uniform('uRes'), this.canvas.width, this.canvas.height);
    gl.uniform2f(uniform('uCenter'), frame.center.x, frame.center.y);
    gl.uniform1f(uniform('uRadius'), frame.radius);
    gl.uniform1f(uniform('uCleanup'), frame.cleanup);
    gl.uniform1f(uniform('uTime'), frame.time);
    gl.uniform1f(uniform('uRef'), Math.max(this.canvas.width, this.canvas.height) / this.canvasScale);
    gl.uniform2f(uniform('uSeed'), frame.seed.x, frame.seed.y);
    const cos = Math.cos(frame.seed.angle);
    const sin = Math.sin(frame.seed.angle);
    gl.uniformMatrix2fv(uniform('uSeedRot'), false, [cos, sin, -sin, cos]);

    gl.uniform1f(uniform('uTendril'), inkParams.tendril);
    gl.uniform1f(uniform('uNoiseScale'), inkParams.noiseScale);
    gl.uniform1f(uniform('uSoftness'), inkParams.softness);
    gl.uniform1f(uniform('uDrift'), inkParams.drift);
    gl.uniform3fv(uniform('uRimColor'), RIM_COLOR[frame.to]);

    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return true;
  }
}
