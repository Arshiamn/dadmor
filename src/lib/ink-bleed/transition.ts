/**
 * Ink-bleed theme transition orchestrator, ported from the reference's
 * ui/inkTransition.ts and adapted to dadmor.
 *
 * The mechanism is the reference's, unchanged: two viewport html2canvas
 * snapshots (one per theme, theme flipped only inside html2canvas's cloned
 * document so the live page never flickers) are uploaded as GPU textures;
 * on toggle, a fixed fullscreen WebGL2 canvas shows the OLD snapshot, the
 * live DOM flips to the new theme instantly underneath, and a single GSAP
 * tween (power3.out, 1.4 s) drives the ink shader's radius/cleanup/time
 * uniforms. When the spread finishes the overlay fades out over 150 ms
 * onto the already-flipped live DOM.
 *
 * Dadmor adaptations (see capture.ts / renderer.ts for the details):
 * - Viewport snapshots, not full-document ones; the layout key includes
 *   the scroll offset, and a stale cache falls back to the CSS cross-fade
 *   instead of morphing a wrong viewport.
 * - No mid-spread interruption: dadmor's v34 discipline queues a click
 *   that lands mid-morph and runs it after the morph settles, so the
 *   reference's freeze-the-frame-into-a-framebuffer path is not needed.
 * - The toggle button cannot sit above the overlay the way the reference's
 *   can: dadmor's sticky header (z-index 50) forms a stacking context, so
 *   a child z-index can never escape it. Instead a "ghost", a fixed clone
 *   of the button at its exact rect, rides above the overlay for the
 *   morph, holding the old icon/chrome until the ink front reaches it
 *   (the reference's inkArrival math), then cross-fades to the new icon.
 *   The live button stays clickable underneath (the overlay is
 *   pointer-events: none), so the v34 pending-flip logic still works.
 * - The live lion is wound to its breathing peak at toggle time and held
 *   there by the freeze class for the morph (capture.normalizeLionToPeak),
 *   so the live page at lift matches the snapshots, which the clone
 *   surgery renders at the same peak.
 * - Lenis is stopped for the morph (a scroll mid-morph would desync the
 *   viewport textures) and restarted when the overlay lifts.
 * - Fallback is the reference's 0.45 s CSS colour cross-fade, NOT the
 *   rejected clip-path ink (deleted from legacy.css with this port).
 *   `?gl=0` forces it, like the reference.
 */
import gsap from 'gsap';
import {
  captureViewport,
  getTheme,
  layoutKey,
  normalizeLionToPeak,
  otherTheme,
  renderScale,
} from './capture';
import type { Theme } from './capture';
import { getLenis } from '../lenis-ref';
import { CSS_FADE_S, INK_FADE_OUT_S, inkParams } from './params';
import { InkRenderer } from './renderer';
import type { InkFrame } from './renderer';

export interface Point {
  x: number;
  y: number;
}

const EASE = 'power3.out';
const RESIZE_DEBOUNCE_MS = 250;
// Scroll re-captures wait until scrolling has FULLY stopped (2026-12-09):
// the old 500 ms debounce fired on every settle while the user was still
// scrolling, so a slow laptop paid a full main-thread capture per flick.
const SCROLL_DEBOUNCE_MS = 1500;

/**
 * Spread shape over time. `growth`: base radius at progress 1 relative to
 * the farthest corner. `cleanupFrom`: fraction of the (linear) duration
 * after which a uniform extra reach slowly eats whatever the noise left
 * behind, so the page is fully covered exactly at the end. `cleanupReach`:
 * that extra reach at t = 1, relative to the farthest corner.
 */
export const SPREAD = { growth: 0.7, cleanupFrom: 0.45, cleanupReach: 0.4, cleanupPow: 2 };

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

type ActiveFrame = Omit<InkFrame, 'progress' | 'radius' | 'time' | 'cleanup'>;

/** The sun/moon icons, copied verbatim from Chrome.tsx (SunIcon/MoonIcon). */
const ICON_SVG: Record<Theme, string> = {
  dark: '<svg class="icon-sun" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>',
  light: '<svg class="icon-moon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M20.4 14.2A8.3 8.3 0 0 1 9.8 3.6a8.3 8.3 0 1 0 10.6 10.6z" /></svg>',
};

/**
 * Orchestrates the theme transition:
 *  1. keeps fresh snapshots of both themes on the GPU (pre-captured,
 *     re-captured on layout/scroll change)
 *  2. on toggle, covers the page with the "from" image, flips the live DOM
 *     underneath, spreads the ink, then fades the overlay away onto the
 *     already-flipped page
 *  3. falls back to a CSS colour cross-fade without WebGL2, with
 *     `?gl=0`, or before snapshots are ready; instant swap under
 *     prefers-reduced-motion
 */
export class InkTransition {
  private readonly renderer: InkRenderer | null;
  private readonly toggleButton: HTMLButtonElement | null;
  private readonly state = { progress: 0, time: 0 };
  private tween: gsap.core.Tween | null = null;
  private fade: gsap.core.Tween | null = null;
  private ghostSwap: gsap.core.Tween | null = null;
  private frame: ActiveFrame | null = null;
  private cssFadeTimer = 0;
  private onDone: (() => void) | null = null;
  private ghost: HTMLButtonElement | null = null;

  private captureGen = 0;
  private capturing = false;
  private captureQueued = false;
  private scheduleTimer = 0;
  private assembleWaits = 0;
  // Scroll-settle tracking (2026-12-09): a capture taken mid-scroll
  // bakes a half-scrolled viewport and its key is stale on arrival.
  private scrolling = false;
  private scrollSettleTimer = 0;

  constructor(canvas: HTMLCanvasElement, toggleButton: HTMLButtonElement | null, opts: { webgl?: boolean } = {}) {
    this.toggleButton = toggleButton;

    this.renderer = opts.webgl === false ? null : InkRenderer.create(canvas);
    if (!this.renderer) {
      document.documentElement.dataset.ink = 'css';
      return;
    }
    document.documentElement.dataset.ink = 'webgl';

    this.renderer.resize(renderScale());
    this.renderer.watchContext(
      () => this.cancel(),
      () => this.scheduleCapture(0),
    );

    window.addEventListener('resize', () => {
      this.renderer?.resize(renderScale());
      this.repositionGhost();
      if (this.frame) this.draw();
      this.scheduleCapture(RESIZE_DEBOUNCE_MS);
    });
    // Viewport snapshots go stale on scroll: re-capture once scrolling
    // has fully stopped (2026-12-09). While scrolling, captureAll defers
    // (see the guard there) and the settle timer below is what retries.
    window.addEventListener(
      'scroll',
      () => {
        this.scrolling = true;
        window.clearTimeout(this.scrollSettleTimer);
        this.scrollSettleTimer = window.setTimeout(() => {
          this.scrolling = false;
          if (!document.hidden) this.scheduleCapture(0);
        }, SCROLL_DEBOUNCE_MS);
      },
      { passive: true },
    );
    // Catches document-height changes that aren't window resizes (late fonts, images).
    new ResizeObserver(() => this.scheduleCapture(RESIZE_DEBOUNCE_MS)).observe(document.body);
    // Snapshots are skipped under reduced motion; take them if the preference is lifted.
    window
      .matchMedia('(prefers-reduced-motion: reduce)')
      .addEventListener('change', () => this.scheduleCapture(0));

    void document.fonts.ready.then(() => this.scheduleCapture(0));
  }

  get isWebGL(): boolean {
    return this.renderer !== null;
  }

  get isAnimating(): boolean {
    return this.frame !== null;
  }

  /**
   * Toggle the theme, spreading from `point` (viewport CSS px) or from the
   * toggle button. `apply` is App's theme switch (React state + data-theme
   * + localStorage); `onDone` fires exactly once when the visual transition
   * has fully completed (overlay gone), App releases its in-flight guard
   * there and runs one queued flip, if any.
   */
  toggle(opts: { point?: Point; apply: () => void; onDone: () => void }): void {
    // Defensive: App's v34 guard means this never fires mid-morph. If it
    // somehow does, do nothing, App's 2000 ms safety net is the backstop.
    if (this.frame) return;
    const to = otherTheme(getTheme());
    const renderer = this.renderer;
    const scale = renderScale();
    const key = layoutKey(scale);

    // Reduced motion: instant swap, exactly as dadmor did before the port.
    if (reducedMotion()) {
      opts.apply();
      opts.onDone();
      return;
    }

    const canAnimate =
      renderer !== null &&
      !renderer.isLost &&
      renderer.hasValid(to, key) &&
      renderer.hasValid(getTheme(), key);

    if (!canAnimate || !renderer) {
      this.crossFade(opts.apply, opts.onDone);
      if (renderer) this.scheduleCapture(0);
      return;
    }

    const center = opts.point ?? this.toggleCenter();
    const maxDist = farthestCorner(center);
    const seed = randomSeed();
    this.frame = { from: getTheme(), to, center, maxDist, seed };
    this.state.progress = 0;
    this.state.time = 0;
    this.onDone = opts.onDone;

    // Freeze the live page at the snapshots' phase: the lion to its
    // breathing peak (so it meets the overlay at lift), everything else
    // paused, Lenis stopped so the viewport cannot desync mid-morph.
    normalizeLionToPeak();
    document.documentElement.classList.add('ink-freeze');
    getLenis()?.stop();

    this.showGhost(to);
    renderer.resize(scale);
    this.draw();
    // Same task: the overlay (showing "from") and the flipped DOM hit the
    // screen together.
    gsap.set(renderer.canvas, { opacity: 1 });
    renderer.canvas.classList.add('is-active');
    opts.apply();

    const duration = inkParams.duration;
    const arrival = this.inkArrival(center, maxDist, this.toggleCenter()) * duration;
    this.ghostSwap = gsap.delayedCall(arrival, () => this.swapGhost());

    this.tween = gsap.to(this.state, {
      progress: 1,
      duration,
      ease: EASE,
      onUpdate: () => {
        // Tween-local seconds: slow motion would slow the drift too.
        this.state.time = this.tween?.time() ?? 0;
        this.draw();
      },
      onComplete: () => this.finish(),
    });
    this.tween.timeScale(inkParams.timeScale);
  }

  /**
   * App's 1500 ms watchdog: if the spread tween is somehow still running
   * (tab throttled, GSAP stalled), jump to the end instead of leaving the
   * overlay up. No-op in the happy path, the tween completes at 1400 ms
   * and only the 150 ms fade is running at 1500 ms.
   */
  forceFinishIfStuck(): boolean {
    if (!this.frame || !this.tween || this.state.progress >= 1) return false;
    this.tween.kill();
    this.tween = null;
    this.state.progress = 1;
    this.state.time = inkParams.duration;
    this.draw();
    this.finish();
    return true;
  }

  /** Plain CSS colour transition (no WebGL2, `?gl=0`, snapshots not ready). */
  private crossFade(apply: () => void, onDone: () => void): void {
    const root = document.documentElement;
    root.classList.add('theme-fade');
    root.style.setProperty('--theme-fade', `${CSS_FADE_S}s`);
    apply();
    window.clearTimeout(this.cssFadeTimer);
    this.cssFadeTimer = window.setTimeout(() => {
      root.classList.remove('theme-fade');
      onDone();
      if (this.captureQueued) this.scheduleCapture(0);
    }, CSS_FADE_S * 1000 + 50);
  }

  private currentFrame(): InkFrame | null {
    if (!this.frame) return null;
    const { progress, time } = this.state;
    const { maxDist } = this.frame;
    const linear = Math.min(1, time / inkParams.duration);
    const ramp = Math.max(0, (linear - SPREAD.cleanupFrom) / (1 - SPREAD.cleanupFrom));
    // Second term only acts in the last ~3% (≈40ms): a guarantee for unlucky seeds so the
    // final frame is exactly the "to" snapshot before the fade (measured residual is 0).
    const cleanup =
      ramp ** SPREAD.cleanupPow * maxDist * SPREAD.cleanupReach + Math.max(0, (linear - 0.97) / 0.03) * maxDist;
    return { ...this.frame, progress, time, radius: progress * maxDist * SPREAD.growth, cleanup };
  }

  private draw(): void {
    const frame = this.currentFrame();
    if (this.renderer && frame) this.renderer.draw(frame);
  }

  private finish(): void {
    const canvas = this.renderer?.canvas;
    this.tween = null;
    if (!canvas) return;
    this.fade = gsap
      .to(canvas, { opacity: 0, duration: INK_FADE_OUT_S, ease: 'none', onComplete: () => this.hide() })
      .timeScale(inkParams.timeScale);
  }

  private hide(): void {
    this.fade = null;
    this.frame = null;
    this.renderer?.canvas.classList.remove('is-active');
    document.documentElement.classList.remove('ink-freeze');
    getLenis()?.start();
    this.removeGhost();
    const done = this.onDone;
    this.onDone = null;
    done?.();
    if (this.captureQueued) this.scheduleCapture(0);
  }

  private cancel(): void {
    if (!this.frame) return;
    this.tween?.kill();
    this.fade?.kill();
    this.ghostSwap?.kill();
    this.tween = this.fade = this.ghostSwap = null;
    this.hide();
  }

  /**
   * Fraction of the duration at which the base ink front reaches `target`
   * (the eased radius inverted; slightly early, since the noise lets the
   * front lead).
   */
  private inkArrival(center: Point, maxDist: number, target: Point): number {
    const dist = Math.hypot(target.x - center.x, target.y - center.y);
    if (dist < 28) return 0;
    const p = Math.min(1, dist / (maxDist * SPREAD.growth * 1.15));
    // Inverse of power3.out, capped: the end-of-spread cleanup sweeps the last corners by ~85%.
    return Math.min(0.85, 1 - Math.cbrt(1 - p));
  }

  private toggleCenter(): Point {
    const r = this.toggleButton?.getBoundingClientRect();
    if (!r) return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }

  // ---------- Toggle ghost (above the overlay) ----------

  /**
   * The sticky header (z-index 50) forms a stacking context, so the live
   * toggle can never sit above the fixed overlay canvas the way the
   * reference's button does. The ghost is a fixed clone of the button at
   * its exact rect, holding the OLD icon and chrome until the ink front
   * reaches it, then cross-fading to the new icon. Pointer-events: none,
   * clicks pass through to the live button underneath, so the v34
   * pending-flip logic keeps working.
   */
  private showGhost(to: Theme): void {
    const btn = this.toggleButton;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const ghost = btn.cloneNode(true) as HTMLButtonElement;
    ghost.classList.add('ink-toggle-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.tabIndex = -1;
    ghost.style.position = 'fixed';
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    ghost.style.margin = '0';
    ghost.style.zIndex = '1001';
    ghost.style.pointerEvents = 'none';
    // Hold the old chrome (the live DOM already has the new theme).
    ghost.style.color = getComputedStyle(btn).color;
    // The live button only ever holds one icon; append the new theme's so
    // the ghost can cross-fade between them when the ink arrives.
    ghost.insertAdjacentHTML('beforeend', ICON_SVG[to]);
    const icons = ghost.querySelectorAll('svg');
    const nextIcon = icons[icons.length - 1];
    if (nextIcon) gsap.set(nextIcon, { opacity: 0 });
    document.body.appendChild(ghost);
    this.ghost = ghost;
  }

  private swapGhost(): void {
    const ghost = this.ghost;
    if (!ghost) return;
    const icons = ghost.querySelectorAll('svg');
    const oldIcon = icons[0];
    const newIcon = icons[icons.length - 1];
    const swap = Math.min(0.18, inkParams.duration * 0.15);
    if (oldIcon) gsap.to(oldIcon, { opacity: 0, rotation: -90, duration: swap, ease: 'power1.out' });
    if (newIcon) gsap.to(newIcon, { opacity: 1, rotation: 0, duration: swap, ease: 'power1.out' });
    // Hand the chrome over to the new theme's colour.
    const live = this.toggleButton ? getComputedStyle(this.toggleButton).color : '';
    if (live) gsap.to(ghost, { color: live, duration: swap, ease: 'power1.out' });
  }

  private repositionGhost(): void {
    const ghost = this.ghost;
    const btn = this.toggleButton;
    if (!ghost || !btn) return;
    const rect = btn.getBoundingClientRect();
    ghost.style.left = `${rect.left}px`;
    ghost.style.top = `${rect.top}px`;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
  }

  private removeGhost(): void {
    this.ghostSwap?.kill();
    this.ghostSwap = null;
    this.ghost?.remove();
    this.ghost = null;
  }

  // ---------- Capture scheduling ----------

  private scheduleCapture(delay: number): void {
    window.clearTimeout(this.scheduleTimer);
    this.scheduleTimer = window.setTimeout(() => void this.captureAll(), delay);
  }

  private async captureAll(): Promise<void> {
    const renderer = this.renderer;
    if (!renderer || renderer.isLost || reducedMotion()) return;

    // Capturing blocks the main thread; never do it mid-animation (or mid
    // CSS fade, which would bake half-transitioned colours into the snapshot).
    if (this.capturing || this.frame || document.documentElement.classList.contains('theme-fade')) {
      this.captureQueued = true;
      return;
    }

    // Never capture mid-scroll either: the viewport is moving, so the
    // snapshot would bake a half-scrolled frame. The scroll settle
    // timer retries once scrolling has stopped.
    if (this.scrolling) {
      this.captureQueued = true;
      return;
    }

    // Hero 07's lion assembles over ~2.6 s on mount and re-scatters on
    // re-entry after scrolling away; the lens wrap carries .is-armed only
    // once the lion is complete (disarmed during a re-scatter, re-armed
    // 2600 ms later). Never bake a half-formed lion into a snapshot:
    // defer while the wrap exists but is not armed yet. Bounded (5 × 1 s)
    // so a hero bug can never starve captures entirely, after that the
    // capture proceeds and the morph falls back to CSS if it was stale.
    // Pages without a hero have no wrap, so the gate is open at once.
    if (document.querySelector('.hero-lens-wrap:not(.is-armed)')) {
      if (this.assembleWaits < 5) {
        this.assembleWaits += 1;
        this.captureQueued = true;
        this.scheduleCapture(1000);
        return;
      }
    }
    this.assembleWaits = 0;

    const scale = renderScale();
    const key = layoutKey(scale);
    const current = getTheme();
    const themes: Theme[] = [current, otherTheme(current)].filter((t) => !renderer.hasValid(t, key));
    this.captureQueued = false;
    if (themes.length === 0) return;

    const gen = ++this.captureGen;
    this.capturing = true;
    try {
      for (const theme of themes) {
        const snap = await captureViewport(theme, scale, renderer.maxTextureSize);
        if (gen !== this.captureGen) return;
        if (snap.key !== layoutKey(renderScale())) {
          // Layout/scroll changed while capturing; this snapshot is already stale.
          this.captureQueued = true;
          break;
        }
        renderer.upload(snap);
        if (import.meta.env.DEV) {
          console.debug(`[ink] captured ${theme} ${snap.canvas.width}×${snap.canvas.height} in ${snap.ms.toFixed(0)}ms`);
        }
      }
    } catch (err) {
      console.error('[ink] capture failed', err);
    } finally {
      this.capturing = false;
    }
    if (this.captureQueued) this.scheduleCapture(RESIZE_DEBOUNCE_MS);
  }
}

function farthestCorner(p: Point): number {
  const w = document.documentElement.clientWidth;
  const h = document.documentElement.clientHeight;
  return Math.max(Math.hypot(p.x, p.y), Math.hypot(w - p.x, p.y), Math.hypot(p.x, h - p.y), Math.hypot(w - p.x, h - p.y)) + 4;
}

function randomSeed(): InkFrame['seed'] {
  return { x: Math.random() * 64 - 32, y: Math.random() * 64 - 32, angle: Math.random() * Math.PI * 2 };
}

// ---------- Singleton: created once, lazily, client-side only ----------

let singleton: InkTransition | null = null;

/**
 * Creates the overlay canvas + renderer and starts pre-capture. Idempotent.
 * Returns the instance (whose isWebGL is false when WebGL2 is unavailable,
 * the caller then uses the CSS fallback). Client-side only: call from an
 * effect or an event handler, never during SSR. The canvas is created
 * imperatively and appended to <body>, it never appears in SSR HTML.
 */
export function initInkTransition(): InkTransition | null {
  if (typeof window === 'undefined' || typeof document === 'undefined') return null;
  if (singleton) return singleton;
  const toggle = document.querySelector<HTMLButtonElement>('.theme-toggle');
  const canvas = document.createElement('canvas');
  canvas.className = 'ink-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.setAttribute('data-html2canvas-ignore', '');
  document.body.appendChild(canvas);
  const params = new URLSearchParams(window.location.search);
  singleton = new InkTransition(canvas, toggle, { webgl: params.get('gl') !== '0' });
  if (import.meta.env.DEV) {
    (window as unknown as { __ink?: InkTransition }).__ink = singleton;
  }
  return singleton;
}

export function getInkTransition(): InkTransition | null {
  return singleton;
}
