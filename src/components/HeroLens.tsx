/**
 * HeroLens — dadmor hero concept 07: a liquid-glass lens over the halftone lion.
 *
 * A standalone, dependency-free (React only) WebGL2 shader lens. It samples
 * the lion artwork *underneath* it and refracts it for real — magnification
 * and bend of the halftone dots, violet/cyan/magenta chromatic fringes at the
 * rim (strongest at the corners and bottom), a wavy liquid bottom edge, a
 * bright rim line and a soft top-left sheen — the look of
 * `hero-logo-07-liquid-glass.png`, not a translucent overlay.
 *
 * How the backdrop is captured (no html2canvas, no new dependency):
 *  - `artworkRef` points at the element that renders the lion — normally an
 *    `<img>` of `dadmor-halftone-logo.svg`. The lens draws that element into
 *    an offscreen canvas (matching its on-screen box, honouring
 *    `object-fit: contain/cover`) and uploads it as the shader texture.
 *  - Inline `<svg>` artwork is serialised to a blob URL and drawn the same way.
 *  - A `<canvas>` lion is drawn directly.
 *  - `artworkSrc` (optional) overrides the capture source with an image URL —
 *    use it when the lion behind the lens is an animated canvas and you want
 *    the lens to refract a still of it.
 *  - IMPORTANT: the lens refracts the artwork element ONLY. Eye glows or any
 *    overlay that must appear bent inside the glass has to be part of that
 *    artwork (baked into the image, or passed via `artworkSrc` as a
 *    composited still). Separate DOM overlays sitting above the lion will NOT
 *    show inside the lens.
 *
 * Motion: the wave phase and the refraction field drift slowly on their own
 * (`drift`, default on) and shift with the pointer (same resolution order as
 * HeroAurora: `pointerRef` > `--px`/`--py` on the nearest `[data-hero]`
 * ancestor > the component's own window pointermove listener). The lens
 * element itself does NOT move — the parent hero should translate it for
 * parallax (see INTEGRATION.md); the shader's refraction follows the pointer
 * either way.
 *
 * Fallback: without WebGL2 the component renders a CSS glass panel
 * (`backdrop-filter: blur() saturate()`, violet tint, rim border) in the same
 * shape. No refraction, no wave — documented as approximate. The same
 * fallback is used if the WebGL context is lost repeatedly.
 * Context loss: a lost context remounts the canvas and rebuilds GL state
 * (up to 3 times).
 *
 * Reduced motion: one static frame (wave frozen, pointer ignored).
 * Mobile (coarse pointer / <=768px): DPR capped at 1, blur taps off, smaller
 * wave — the lens stays WebGL, just cheaper.
 *
 * DOM contract: the lens lives INSIDE the relatively-positioned lion wrapper,
 * absolutely positioned over the lion face, never over the text:
 *   <div class="hero-lion" style={{ position: 'relative' }}>
 *     <img ref={lionRef} src={lionSvg} class="hero-lion-art" />
 *     <HeroLens artworkRef={lionRef} className="hero-lens" />
 *   </div>
 * Size/position come from CSS (`.hero-lens { inset: ... }`) so the
 * implementer controls layout; the component only fills its own box.
 */

import { useEffect, useRef, useState } from 'react';

export interface HeroPointer {
  x: number;
  y: number;
}

export interface HeroLensProps {
  /** Ref to the element that renders the lion artwork (img / inline svg / canvas). */
  artworkRef: React.RefObject<HTMLElement | null>;
  /** Optional image URL overriding the capture source (see header). */
  artworkSrc?: string;
  className?: string;
  style?: React.CSSProperties;
  /** Corner radius in px (default 96). */
  radius?: number;
  /** Magnification of the dots under the glass, 1..1.4 (default 1.12). */
  zoom?: number;
  /** Edge-bend strength, 0..1 (default 0.7). */
  distortion?: number;
  /** Chromatic fringe strength, 0..1 (default 0.5). */
  chromaticAberration?: number;
  /** Frost blur strength, 0..1 (default 0.35). */
  blur?: number;
  /** Violet tint hex (default #8C80FF). */
  tint?: string;
  /** How strongly the tint is applied, 0..1 (default 0.18). */
  tintStrength?: number;
  /** Bottom-edge wave amplitude in px (default 42). */
  waveAmp?: number;
  /** Slow idle drift of the wave / refraction field (default true). */
  drift?: boolean;
  /** Shared pointer source (see header). */
  pointerRef?: React.RefObject<HeroPointer | null>;
  /** Cap on device pixel ratio (default 1.5; mobile forces 1). */
  maxDpr?: number;
  /** Freeze the wave at this time (seconds) — reduced-motion / proof harness. */
  staticTime?: number;
  /** Called with 'webgl' or 'fallback' once the mode is known. */
  onModeChange?: (mode: 'webgl' | 'fallback') => void;
}

const VERT = `#version 300 es
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec4  uMap;      // lens UV -> backdrop texture UV: offset.xy, scale.xy
uniform vec2  uRes;      // lens size in px
uniform float uTime;
uniform vec2  uPointer;  // -1..1, lerped
uniform float uZoom;
uniform float uDistortion;
uniform float uChroma;
uniform float uBlur;
uniform vec3  uTintMul;  // violet tint multiplier
uniform float uTintStrength;
uniform float uRadius;   // corner radius px
uniform float uWaveAmp;  // bottom wave amplitude px
uniform float uLight;    // 0 dark / 1 light
uniform float uQuality;  // 0 = cheap (no blur taps), 1 = full

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

void main() {
  vec2 halfRes = uRes * 0.5;
  // Lens-local coords, origin centre, y UP, in px. (vUv.y = 1 is the top,
  // so (vUv - 0.5) * uRes is already y-up — do NOT flip it: the wave and the
  // bottom-magenta rim both key off -p.y being the bottom edge.)
  vec2 p = (vUv - 0.5) * uRes;

  // --- wavy bottom edge: displace the sample point before the SDF so the
  // zero contour itself dips in a smooth liquid wave. -----------------------
  float bottomness = smoothstep(0.15, 0.95, clamp(-p.y / halfRes.y, 0.0, 1.0));
  float wave = sin(p.x * 0.011 + uTime * 0.45) * 0.6
             + sin(p.x * 0.023 - uTime * 0.31) * 0.4;
  // Pointer nudges the wave phase so the liquid answers the hand.
  wave += 0.35 * sin(p.x * 0.011 + uPointer.x * 2.0);
  vec2 q = p;
  q.y += wave * uWaveAmp * bottomness;

  float d = sdRoundBox(q, halfRes - vec2(1.0), uRadius);
  if (d > 1.5) discard;
  float edgeAA = 1.0 - smoothstep(0.0, 1.5, d);

  // --- refraction ------------------------------------------------------------
  // SDF gradient = outward normal (finite differences, 2 extra SDF evals).
  float e = 1.5;
  vec2 gq = q;
  float dx = sdRoundBox(gq + vec2(e, 0.0), halfRes - vec2(1.0), uRadius)
           - sdRoundBox(gq - vec2(e, 0.0), halfRes - vec2(1.0), uRadius);
  float dy = sdRoundBox(gq + vec2(0.0, e), halfRes - vec2(1.0), uRadius)
           - sdRoundBox(gq - vec2(0.0, e), halfRes - vec2(1.0), uRadius);
  vec2 nrm = normalize(vec2(dx, dy) + vec2(0.0001));

  // 0 deep inside -> 1 at the rim.
  float rim = smoothstep(-46.0, -1.0, d);
  float rim2 = rim * rim;

  // Normalised lens coords (-1..1) for the magnification field.
  vec2 n = p / halfRes;

  // Refraction offset in lens-UV units: strongest at the rim, pointing
  // outward — the classic lens bend. Pointer adds a slow lateral shift so
  // the glass feels alive under the hand.
  vec2 refr = nrm * (rim2 * uDistortion * 0.028)
            + uPointer * vec2(0.006, -0.004) * (0.35 + 0.65 * rim);
  // Liquid ripple near the wavy bottom edge.
  refr.y += sin(vUv.x * 34.0 + uTime * 0.8 + uPointer.x * 3.0)
          * bottomness * rim * 0.0035;

  // Magnify: sample a smaller region around the lens centre.
  vec2 cuv = (vUv - 0.5) / uZoom + 0.5;
  vec2 suv = cuv + refr;

  // Chromatic aberration: R/G/B sampled along the refraction direction at
  // slightly different scales — fringes grow toward the rim.
  float ab = uChroma * (0.002 + rim2 * 0.020);
  vec2 dir = normalize(refr + vec2(0.00001));
  vec2 offR = dir * ab * 1.35;
  vec2 offB = dir * -ab * 1.35;
  vec2 tuvR = uMap.xy + (suv + offR) * uMap.zw;
  vec2 tuv  = uMap.xy + suv * uMap.zw;
  vec2 tuvB = uMap.xy + (suv + offB) * uMap.zw;
  vec3 col;
  col.r = texture(uTex, tuvR).r;
  col.g = texture(uTex, tuv).g;
  col.b = texture(uTex, tuvB).b;

  // Cheap frost blur: 4 extra taps, mixed in by uBlur; skipped on mobile.
  if (uQuality > 0.5 && uBlur > 0.01) {
    vec2 px = vec2(1.0) / uRes * (1.0 + rim * 2.0);
    vec3 b = texture(uTex, uMap.xy + (suv + vec2(px.x, 0.0)) * uMap.zw).rgb
           + texture(uTex, uMap.xy + (suv - vec2(px.x, 0.0)) * uMap.zw).rgb
           + texture(uTex, uMap.xy + (suv + vec2(0.0, px.y)) * uMap.zw).rgb
           + texture(uTex, uMap.xy + (suv - vec2(0.0, px.y)) * uMap.zw).rgb;
    col = mix(col, b * 0.25, uBlur * (0.35 + 0.65 * rim));
  }

  // Violet tint (light mode: gentler, plus a faint white veil).
  col = mix(col, col * uTintMul, uTintStrength);
  col = mix(col, vec3(0.97, 0.97, 1.0), uLight * 0.06);

  // A soft lift inside the glass so the dots read brighter under it,
  // like the sample (glass glow), fading out toward the rim.
  col += vec3(0.045, 0.045, 0.075) * (1.0 - rim);

  // --- rim light: bright edge line, violet-white, drifting cyan at the
  // corners and magenta along the bottom — restrained, per the sample. ------
  float rimLine = exp(-abs(d) * 0.55) * (0.55 + 0.45 * rim);
  vec3 rimCol = vec3(0.72, 0.68, 1.0);
  float cornerness = smoothstep(0.55, 1.0, abs(n.x) * abs(n.y));
  rimCol = mix(rimCol, vec3(0.25, 0.9, 1.0), cornerness * 0.55);
  rimCol = mix(rimCol, vec3(1.0, 0.45, 0.9), smoothstep(0.55, 1.0, -n.y) * 0.5);
  col += rimCol * rimLine * 1.05;

  // --- top light: soft sheen from the upper left + a thin bright top edge --
  float sheen = pow(max(0.0, 1.0 - length((p - vec2(-halfRes.x * 0.28, halfRes.y * 0.34)) / (halfRes.x * 0.62))), 3.0);
  col += vec3(0.55, 0.55, 0.75) * sheen * 0.14;
  float topEdge = exp(-abs(d) * 0.4) * smoothstep(0.15, 0.9, n.y);
  col += vec3(0.8, 0.8, 1.0) * topEdge * 0.3;

  // Micro frost noise, only near the rim.
  float frost = (hash21(floor(vUv * uRes * 0.5)) - 0.5) * 0.05 * rim;
  col += frost;

  fragColor = vec4(col, edgeAA);
}
`;

function parseCssColor(value: string | null, fallback: [number, number, number]): [number, number, number] {
  if (!value) return fallback;
  const v = value.trim();
  const hex = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map((c) => c + c).join('');
    const n = parseInt(h, 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  const rgb = v.match(/rgba?\(([^)]+)\)/);
  if (rgb) {
    const parts = rgb[1].split(',').map((s) => parseFloat(s.trim()));
    if (parts.length >= 3 && parts.every((n) => Number.isFinite(n))) {
      return [parts[0] / 255, parts[1] / 255, parts[2] / 255];
    }
  }
  return fallback;
}

function luminance(c: [number, number, number]): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

function findHeroEl(el: HTMLElement | null): HTMLElement | null {
  let node: HTMLElement | null = el;
  while (node) {
    if (node.hasAttribute('data-hero')) return node;
    node = node.parentElement;
  }
  return null;
}

function parseVarNumber(el: Element, name: string): number | null {
  const v = parseFloat(getComputedStyle(el).getPropertyValue(name));
  return Number.isFinite(v) ? v : null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`HeroLens: could not load artwork "${src}"`));
    img.src = src;
  });
}

async function elementToImage(el: HTMLElement): Promise<HTMLImageElement> {
  if (el instanceof HTMLImageElement) {
    if (el.complete && el.naturalWidth > 0) return el;
    return loadImage(el.currentSrc || el.src);
  }
  if (el instanceof HTMLCanvasElement) {
    const img = new Image();
    img.src = el.toDataURL('image/png');
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = rej;
    });
    return img;
  }
  if (el instanceof SVGElement) {
    const xml = new XMLSerializer().serializeToString(el);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    try {
      return await loadImage(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  throw new Error('HeroLens: artworkRef must point at an <img>, <svg> or <canvas> element');
}

export default function HeroLens({
  artworkRef,
  artworkSrc,
  className,
  style,
  radius = 96,
  zoom = 1.12,
  distortion = 0.7,
  chromaticAberration = 0.5,
  blur = 0.35,
  tint = '#8C80FF',
  tintStrength = 0.18,
  waveAmp = 42,
  drift = true,
  pointerRef,
  maxDpr = 1.5,
  staticTime = 5.1,
  onModeChange,
}: HeroLensProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<'pending' | 'webgl' | 'fallback'>('pending');
  // Remount key: on a WebGL context loss the canvas is replaced and the
  // effect re-runs, rebuilding GL state. After 3 consecutive losses the
  // lens gives up on WebGL and takes the CSS fallback instead.
  const [glKey, setGlKey] = useState(0);
  const lostCount = useRef(0);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    let disposed = false;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      lostCount.current += 1;
      if (lostCount.current <= 3) setGlKey((k) => k + 1);
      else {
        setMode('fallback');
        onModeChange?.('fallback');
      }
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) {
      setMode('fallback');
      onModeChange?.('fallback');
      return;
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mobile = window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 768;
    const dprCap = Math.min(window.devicePixelRatio || 1, mobile ? 1 : maxDpr);

    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[HeroLens] shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) {
      setMode('fallback');
      onModeChange?.('fallback');
      return;
    }
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[HeroLens] link error:', gl.getProgramInfoLog(prog));
      setMode('fallback');
      onModeChange?.('fallback');
      return;
    }
    gl.useProgram(prog);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const U = {
      tex: gl.getUniformLocation(prog, 'uTex'),
      map: gl.getUniformLocation(prog, 'uMap'),
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      pointer: gl.getUniformLocation(prog, 'uPointer'),
      zoom: gl.getUniformLocation(prog, 'uZoom'),
      distortion: gl.getUniformLocation(prog, 'uDistortion'),
      chroma: gl.getUniformLocation(prog, 'uChroma'),
      blur: gl.getUniformLocation(prog, 'uBlur'),
      tintMul: gl.getUniformLocation(prog, 'uTintMul'),
      tintStrength: gl.getUniformLocation(prog, 'uTintStrength'),
      radius: gl.getUniformLocation(prog, 'uRadius'),
      waveAmp: gl.getUniformLocation(prog, 'uWaveAmp'),
      light: gl.getUniformLocation(prog, 'uLight'),
      quality: gl.getUniformLocation(prog, 'uQuality'),
    };

    // Static uniforms.
    const tintRgb = parseCssColor(tint, [0x8c / 255, 0x80 / 255, 0xff / 255]);
    gl.uniform1i(U.tex, 0);
    gl.uniform1f(U.zoom, zoom);
    gl.uniform1f(U.distortion, distortion);
    gl.uniform1f(U.chroma, chromaticAberration);
    gl.uniform1f(U.blur, mobile ? blur * 0.5 : blur);
    gl.uniform3f(U.tintMul, 0.82 + tintRgb[0] * 0.18, 0.78 + tintRgb[1] * 0.18, 0.95 + tintRgb[2] * 0.12);
    gl.uniform1f(U.tintStrength, tintStrength);
    gl.uniform1f(U.radius, radius);
    gl.uniform1f(U.waveAmp, mobile ? waveAmp * 0.6 : waveAmp);
    gl.uniform1f(U.quality, mobile ? 0 : 1);

    // Theme (light mode: gentler tint + veil, handled in-shader via uLight).
    const applyTheme = () => {
      const rootEl = document.documentElement;
      const cs = getComputedStyle(rootEl);
      const bg = parseCssColor(
        cs.getPropertyValue('--hero-bg') || cs.getPropertyValue('--color-bg'),
        rootEl.getAttribute('data-theme') === 'light'
          ? [0xe9 / 255, 0xeb / 255, 0xf7 / 255]
          : [0x0b / 255, 0x0a / 255, 0x14 / 255],
      );
      const isLight = rootEl.getAttribute('data-theme') === 'light' || luminance(bg) > 0.5;
      gl.uniform1f(U.light, isLight ? 1 : 0);
    };
    applyTheme();
    const themeObs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && (m.attributeName === 'data-theme' || m.attributeName === 'style')) {
          applyTheme();
          updateTexture(); // the captured field colour follows the theme
          render(timeNow());
        }
      }
    });
    themeObs.observe(document.documentElement, { attributes: true });

    // --- backdrop texture -----------------------------------------------------
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    // Offscreen canvas holding the artwork, drawn exactly as the browser
    // lays the element out (same box, same object-fit).
    const capture = document.createElement('canvas');
    const capCtx = capture.getContext('2d');

    const updateTexture = async () => {
      if (disposed || !capCtx) return;
      const artEl = artworkRef.current;
      let img: HTMLImageElement | null = null;
      let box: DOMRect | null = null;
      try {
        if (artworkSrc) {
          img = await loadImage(artworkSrc);
          box = artEl ? artEl.getBoundingClientRect() : null;
        } else if (artEl) {
          img = await elementToImage(artEl);
          box = artEl.getBoundingClientRect();
        }
      } catch (err) {
        console.warn('[HeroLens]', err);
        setMode('fallback');
        onModeChange?.('fallback');
        return;
      }
      if (!img || !box || box.width === 0 || box.height === 0) return;

      // Texture resolution: box size at capture DPR, capped at 1024px.
      const capScale = Math.min(dprCap, 1024 / Math.max(box.width, box.height));
      capture.width = Math.max(2, Math.round(box.width * capScale));
      capture.height = Math.max(2, Math.round(box.height * capScale));
      // The artwork is dots on transparency — fill the field with the hero
      // background first, or the lens interior renders black where there
      // are no dots. (Animated layers behind the lion, e.g. the aurora, are
      // NOT captured — see INTEGRATION.md §4. This is a known limitation.)
      const bgCss = getComputedStyle(document.documentElement);
      const bgRgb = parseCssColor(
        bgCss.getPropertyValue('--hero-bg') || bgCss.getPropertyValue('--color-bg'),
        document.documentElement.getAttribute('data-theme') === 'light'
          ? [0xe9 / 255, 0xeb / 255, 0xf7 / 255]
          : [0x0b / 255, 0x0a / 255, 0x14 / 255],
      );
      capCtx.fillStyle = `rgb(${Math.round(bgRgb[0] * 255)}, ${Math.round(bgRgb[1] * 255)}, ${Math.round(bgRgb[2] * 255)})`;
      capCtx.fillRect(0, 0, capture.width, capture.height);
      if (img instanceof HTMLImageElement && artEl instanceof HTMLImageElement) {
        const fit = getComputedStyle(artEl).objectFit || 'fill';
        const iw = img.naturalWidth;
        const ih = img.naturalHeight;
        if ((fit === 'contain' || fit === 'cover') && iw > 0 && ih > 0) {
          const s = fit === 'contain'
            ? Math.min(capture.width / iw, capture.height / ih)
            : Math.max(capture.width / iw, capture.height / ih);
          const dw = iw * s;
          const dh = ih * s;
          capCtx.drawImage(img, (capture.width - dw) / 2, (capture.height - dh) / 2, dw, dh);
        } else {
          capCtx.drawImage(img, 0, 0, capture.width, capture.height);
        }
      } else {
        capCtx.drawImage(img, 0, 0, capture.width, capture.height);
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, capture);
      updateMap(box);
    };

    // Lens UV -> texture UV mapping, recomputed on resize/scroll.
    // Texture v=0 is the TOP row of the uploaded canvas (no Y flip), while
    // lens vUv.y=1 is the top of the lens — hence the negative Y scale.
    const updateMap = (box?: DOMRect) => {
      const lensRect = root.getBoundingClientRect();
      const b = box ?? artworkRef.current?.getBoundingClientRect();
      if (!b || lensRect.width === 0 || lensRect.height === 0) return;
      const ox = (lensRect.left - b.left) / b.width;
      const oyTop = (lensRect.top - b.top) / b.height;
      const sx = lensRect.width / b.width;
      const sy = lensRect.height / b.height;
      gl.uniform4f(U.map, ox, oyTop + sy, sx, -sy);
    };

    // --- pointer (same resolution order as HeroAurora) -------------------------
    const pointer: HeroPointer = { x: 0, y: 0 };
    const target: HeroPointer = { x: 0, y: 0 };
    let heroEl: HTMLElement | null = null;
    const onPointerMove = (e: PointerEvent) => {
      target.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      target.y = Math.max(-1, Math.min(1, -((e.clientY / window.innerHeight) * 2 - 1)));
    };
    if (!pointerRef) {
      heroEl = findHeroEl(root.parentElement);
      const probe = heroEl ? parseVarNumber(heroEl, '--px') : null;
      if (probe === null) window.addEventListener('pointermove', onPointerMove, { passive: true });
    }
    const readPointerTarget = () => {
      if (pointerRef?.current) {
        target.x = Math.max(-1, Math.min(1, pointerRef.current.x));
        target.y = Math.max(-1, Math.min(1, pointerRef.current.y));
      } else if (heroEl) {
        const px = parseVarNumber(heroEl, '--px');
        const py = parseVarNumber(heroEl, '--py');
        if (px !== null) target.x = Math.max(-1, Math.min(1, px));
        if (py !== null) target.y = Math.max(-1, Math.min(1, py));
      }
    };

    // --- sizing / render loop ---------------------------------------------------
    let raf = 0;
    let running = false;
    let visible = true;
    let start = performance.now();
    let timeOffset = staticTime;
    const timeNow = () => (performance.now() - start) / 1000;

    const resize = () => {
      const w = root.clientWidth;
      const h = root.clientHeight;
      if (w === 0 || h === 0) return;
      const cw = Math.round(w * dprCap);
      const ch = Math.round(h * dprCap);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      gl.uniform2f(U.res, cw, ch);
      updateMap();
    };

    const render = (t: number) => {
      resize();
      gl.uniform1f(U.time, drift && !reduced ? t : staticTime);
      gl.uniform2f(U.pointer, reduced ? 0 : pointer.x, reduced ? 0 : pointer.y);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = () => {
      if (disposed) return;
      readPointerTarget();
      pointer.x += (target.x - pointer.x) * 0.08;
      pointer.y += (target.y - pointer.y) * 0.08;
      render(timeNow());
      raf = requestAnimationFrame(frame);
    };
    const startLoop = () => {
      if (running || disposed) return;
      running = true;
      start = performance.now() - timeOffset * 1000;
      raf = requestAnimationFrame(frame);
    };
    const stopLoop = () => {
      if (running) timeOffset = timeNow();
      running = false;
      cancelAnimationFrame(raf);
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && !document.hidden;
        if (reduced) return;
        if (visible) startLoop();
        else stopLoop();
      },
      { threshold: 0 },
    );
    io.observe(root);
    const onVisibility = () => {
      if (reduced) return;
      if (document.hidden) stopLoop();
      else if (visible) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    const ro = new ResizeObserver(() => {
      updateTexture();
      render(timeNow());
    });
    ro.observe(root);
    if (artworkRef.current) ro.observe(artworkRef.current);
    const onScroll = () => updateMap();
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });

    updateTexture().then(() => {
      if (disposed) return;
      setMode('webgl');
      onModeChange?.('webgl');
      if (reduced) render(staticTime);
      else startLoop();
    });

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      themeObs.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('scroll', onScroll, { capture: true });
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    // Re-run when the canvas is remounted after a context loss.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glKey]);

  if (mode === 'fallback') {
    return (
      <div
        ref={rootRef}
        aria-hidden="true"
        className={className}
        style={{
          position: 'absolute',
          pointerEvents: 'none',
          borderRadius: radius,
          background: 'rgba(140, 128, 255, 0.10)',
          backdropFilter: `blur(${Math.round(6 + blur * 10)}px) saturate(1.3) brightness(1.04)`,
          WebkitBackdropFilter: `blur(${Math.round(6 + blur * 10)}px) saturate(1.3) brightness(1.04)`,
          border: '1px solid rgba(140, 128, 255, 0.45)',
          boxShadow:
            'inset 0 1px 0 rgba(255,255,255,0.35), inset 0 0 24px rgba(140,128,255,0.18), 0 0 32px rgba(140,128,255,0.12)',
          ...style,
        }}
      />
    );
  }

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={className}
      style={{ position: 'absolute', pointerEvents: 'none', ...style }}
    >
      <canvas
        key={glKey}
        ref={canvasRef}
        style={{ display: 'block', width: '100%', height: '100%' }}
      />
    </div>
  );
}
