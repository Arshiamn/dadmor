/**
 * Viewport html2canvas snapshots for the ink-bleed transition.
 *
 * Adapted from the reference (capture.ts) — same lazy html2canvas import,
 * same DPR caps, same texture-size clamp — but VIEWPORT-sized, not
 * full-document: dadmor pages are long (home is ~7500 px tall), and two
 * full-document textures at DPR 1.5 would be multi-megapixel RGBA8 uploads
 * on every toggle. A viewport snapshot is only valid at the scroll offset
 * it was taken at, so the layout key includes the scroll position and the
 * transition falls back to the CSS cross-fade when the cache is stale
 * (transition.ts), instead of morphing a wrong viewport.
 *
 * Three dadmor-specific problems this file solves (all measured on the
 * real home page before the port was written):
 *
 * 1. color-mix() kills stock html2canvas. Chrome serializes a resolved
 *    color-mix() as `color(srgb …)` in computed styles; html2canvas 1.4.1
 *    only parses rgb()/rgba()/hsl(). One unresolved `color(` anywhere in a
 *    computed background/border/text colour throws the WHOLE capture.
 *    Fix: onclone walks every cloned element, rewrites unsupported colour
 *    functions to rgba() (see color.ts) and sets them inline.
 * 2. The lion SVG's fills are `fill="var(--lion-ink)"` / `var(--lion-eyes)`.
 *    html2canvas serializes inline <svg> to a data-URL image; CSS custom
 *    properties and classes do not survive that serialization, so the lion
 *    would paint black/default. Fix: onclone inlines the computed fill /
 *    stroke / opacity / colour of every SVG element (the repo's own
 *    liquid-glass/dom-snapshot.ts#drawSvg pattern).
 * 3. Animations would bake the wrong phase. The clone's animations restart
 *    from 0 (assemble scattered, breathing at its 0.35 trough, aurora
 *    un-drifted, glitch mid-slice). Fix: onclone injects a style killing
 *    every transition and animation in the clone, so everything renders at
 *    its base (final) state — the lion at full opacity (its breathing peak),
 *    assemble complete, aurora at rest. The eyes' peak glow filter is set
 *    inline (it survives SVG serialization — the browser renders the
 *    serialized SVG as an image, filter included).
 *
 * What html2canvas still cannot paint (accepted, documented):
 * - `filter: blur(28px)` on the aurora ribbons is ignored, so the ribbons
 *   render as sharp-edged gradient bars instead of soft aurora. Their
 *   colour/position/opacity are right (computed backgrounds are inlined);
 *   only the softness is missing for the 1.4 s of the morph.
 * - `mix-blend-mode` is ignored, so the foil would paint as an opaque
 *   rainbow slab over the lion. The foil is hidden in both snapshots
 *   instead (it is decorative, hidden on mobile anyway) and returns the
 *   moment the overlay lifts.
 * - `backdrop-filter` is ignored: the sticky header glass renders as its
 *   flat translucent tint over the page background in the snapshots.
 * - WebGL2 canvases cannot be painted (preserveDrawingBuffer:false, so
 *   html2canvas reads an empty buffer): hero 07's shader aurora
 *   (.hero-aurora) paints as an opaque black slab over the backdrop and
 *   the liquid-glass lens (.hero-lens-wrap) as a grey slab with a black
 *   box over the lion's face. Both are hidden in the clone: the aurora
 *   falls back to the static .aurora-glow underneath (inlined by step 4 —
 *   that span exists precisely as the no-WebGL2 aurora), and the lion
 *   shows un-lensed. The 2D dot-field canvas paints fine and is kept.
 *   The hidden .hero-lens-still <img> is hidden too (it feeds the lens
 *   only; visibility:hidden in the live DOM, but it must not leak into
 *   a snapshot).
 */

export type Theme = 'light' | 'dark';

export interface Snapshot {
  theme: Theme;
  canvas: HTMLCanvasElement;
  /** Texture pixels per CSS pixel. */
  scale: number;
  /** Layout + scroll this snapshot is valid for; see {@link layoutKey}. */
  key: string;
  scrollX: number;
  scrollY: number;
  ms: number;
}

const BACKGROUND: Record<Theme, string> = {
  light: '#e9ebf7', // Pale Indigo
  dark: '#0b0a14',
};

export function otherTheme(theme: Theme): Theme {
  return theme === 'dark' ? 'light' : 'dark';
}

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

const isCoarsePointer = (): boolean => window.matchMedia('(pointer: coarse)').matches;

/** Device-pixel ratio used for both the snapshots and the overlay canvas. */
export function renderScale(): number {
  const cap = isCoarsePointer() ? 1.5 : 2;
  return Math.min(window.devicePixelRatio || 1, cap);
}

/**
 * Identifies the viewport + scroll a snapshot depends on. Viewport height
 * is included (unlike the reference, which excludes it for full-document
 * captures): a viewport snapshot's content depends on it.
 */
export function layoutKey(scale: number): string {
  const el = document.documentElement;
  return `${el.clientWidth}x${el.clientHeight}@${scale}+${Math.round(window.scrollX)},${Math.round(window.scrollY)}`;
}

/**
 * The lion's breathing/eyes-glow animations are CSS animations on the
 * `.lion-breathing` subtree. At toggle time the live lion is wound to its
 * breathing peak (50% of the 3 s cycle: whole-lion opacity 1, eyes at full
 * glow) and held there by the freeze class for the whole morph, so the live
 * page at lift matches the snapshots — which the clone surgery renders at
 * the same peak (animations killed in the clone -> base state = peak).
 * No-op when the lion is absent (non-hero pages) or the animations are not
 * running (light theme: dots/face are static, only the eyes pulse).
 */
export function normalizeLionToPeak(): void {
  try {
    document
      .querySelectorAll('.lion-breathing .lion-dots, .lion-breathing .lion-face, .lion-breathing .lion-eyes')
      .forEach((el) => {
        el.getAnimations().forEach((anim) => {
          const name = (anim as CSSAnimation).animationName ?? '';
          if (!name.startsWith('lion-breathe') && !name.startsWith('lion-eyes-glow')) return;
          const timing = anim.effect?.getComputedTiming();
          const duration = typeof timing?.duration === 'number' ? timing.duration : 0;
          if (duration > 0) anim.currentTime = duration / 2;
        });
      });
  } catch {
    /* WAAPI unavailable or animation not settable — the morph still works,
       the lion just meets the overlay at whatever phase it is in. */
  }
}

// Colour-bearing computed properties html2canvas parses (and throws on when
// they contain a CSS Color 4 function). fill/stroke are included for the
// inline-SVG inlining step below.
const COLOR_PROPS = [
  'backgroundImage',
  'backgroundColor',
  'borderTopColor',
  'borderRightColor',
  'borderBottomColor',
  'borderLeftColor',
  'color',
  'boxShadow',
  'textShadow',
  'outlineColor',
  'textDecorationColor',
  'caretColor',
  'fill',
  'stroke',
] as const;

/**
 * Everything html2canvas cannot paint is fixed (or explicitly dropped) here,
 * inside its cloned document — the live page is never touched.
 */
function cloneSurgery(doc: Document, theme: Theme): void {
  const win = doc.defaultView ?? window;
  doc.documentElement.dataset.theme = theme;

  // 1. No transitions, no animations in the clone: the theme flip above
  //    must not animate, entrance animations must render at their final
  //    (base) state, the breathing lion at its peak, the glitch off.
  const freeze = doc.createElement('style');
  freeze.id = 'ink-clone-freeze';
  freeze.textContent =
    '*, *::before, *::after { transition: none !important; animation: none !important; }';
  doc.head.appendChild(freeze);

  // 2. Live-only elements: the toggle stays live above the overlay (it is
  //    hidden in snapshots via [data-ink-live], visibility so the nav does
  //    not shift); the foil would paint as an opaque slab (mix-blend-mode
  //    is ignored); the custom cursor would be burned into the texture
  //    wherever the pointer is; the scroll rail and the overlay itself
  //    must never be snapshotted. Hero 07's WebGL2 canvases cannot be
  //    painted either (see header note): the shader aurora and the
  //    liquid-glass lens + the still image that feeds it are hidden; the
  //    static .aurora-glow fallback and the un-lensed lion remain.
  doc.querySelectorAll<HTMLElement>('[data-ink-live]').forEach((el) => {
    el.style.visibility = 'hidden';
  });
  doc
    .querySelectorAll('.foil, .cursor-dot, .cursor-ring, .scroll-progress, .ink-canvas, .ink-toggle-ghost, .hero-aurora, .hero-lens-wrap, .hero-lens-still')
    .forEach((el) => {
      (el as HTMLElement).style.display = 'none';
    });
  doc.querySelectorAll('.glitching').forEach((el) => el.classList.remove('glitching'));

  // 3. Header glass: backdrop-filter is ignored, so render the header with
  //    its flat translucent tint (the computed background colour) instead
  //    of a transparent background over whatever is beneath.
  const header = doc.querySelector<HTMLElement>('.site-header');
  if (header) {
    const cs = win.getComputedStyle(header);
    header.style.background = cs.backgroundColor;
    header.style.backdropFilter = 'none';
    header.style.setProperty('-webkit-backdrop-filter', 'none');
  }

  // 4. Aurora: html2canvas drops color-mix() declarations, so the ribbons
  //    would vanish. Resolve each element's computed background (the
  //    browser has already resolved color-mix to concrete color(srgb …)
  //    stops) and write it back inline — after the color() -> rgba()
  //    conversion in step 5. filter: blur() is still ignored (accepted:
  //    ribbons render sharp-edged, colour/position right).
  const auroraEls = doc.querySelectorAll<HTMLElement>('.aurora-glow, .aurora-ribbon, .aurora-streak');
  auroraEls.forEach((el) => {
    el.style.backgroundImage = win.getComputedStyle(el).backgroundImage;
    el.style.filter = 'none';
  });

  // 5. Colour-function rewrite + SVG inlining: rewriteCloneColors() runs
  //    right after this surgery, inside the same onclone (see captureViewport).

  // 6. Lion eyes at peak glow: with animations killed the eyes render at
  //    their base (flat, no glow). The peak filter survives SVG
  //    serialization (the browser renders the serialized SVG as an image),
  //    so set it inline with the clone theme's resolved eye colour.
  const eyeColor = win
    .getComputedStyle(doc.documentElement)
    .getPropertyValue('--lion-eyes')
    .trim();
  if (eyeColor) {
    const peak =
      theme === 'dark'
        ? `drop-shadow(0 0 8px #d6ffe2) drop-shadow(0 0 28px ${eyeColor}) drop-shadow(0 0 80px ${eyeColor}) drop-shadow(0 0 170px ${eyeColor})`
        : `drop-shadow(0 0 2px ${eyeColor}) drop-shadow(0 0 7px ${eyeColor})`;
    doc.querySelectorAll<HTMLElement>('.lion-breathing .lion-eyes').forEach((el) => {
      el.style.opacity = '1';
      el.style.filter = peak;
    });
  }
  doc.querySelectorAll<HTMLElement>('.lion-breathing .lion-dots, .lion-breathing .lion-face').forEach((el) => {
    el.style.opacity = '1';
  });
  // 6b. Lion dots: each circle's opacity/transform comes from the
  //     `lion-dot-in` / `lion-dot-scatter` animation (fill both). The
  //     clone kills animations, and html2canvas serializes the SVG from
  //     the clone — a circle caught mid-assemble (or mid-scatter) would
  //     serialize at opacity 0 / scattered. Force every circle to its
  //     final state inline so the snapshot always shows the complete lion.
  doc.querySelectorAll<SVGCircleElement>('.lion-dots circle').forEach((c) => {
    c.style.opacity = '1';
    c.style.transform = 'none';
  });
}

/**
 * Walks the cloned document rewriting unsupported CSS Color 4 functions to
 * rgba() and inlining computed SVG paints. Kept separate from cloneSurgery
 * so the (synchronous) html2canvas onclone stays small; the colour module
 * is imported by captureViewport before the capture runs.
 */
export function rewriteCloneColors(
  doc: Document,
  toRgba: (value: string) => string,
  hasUnsupportedColor: (value: string) => boolean,
): void {
  const win = doc.defaultView ?? window;
  const all = doc.querySelectorAll('*');
  for (let i = 0; i < all.length; i++) {
    const el = all[i] as HTMLElement;
    const cs = win.getComputedStyle(el);
    for (const prop of COLOR_PROPS) {
      const value = cs[prop as keyof CSSStyleDeclaration] as unknown as string;
      if (typeof value === 'string' && value !== '' && hasUnsupportedColor(value)) {
        (el.style as unknown as Record<string, string>)[prop] = toRgba(value);
      }
    }
    // Inline SVG: classes and var() fills do not survive serialization to
    // an image (see module header). Inline styles do.
    if (el instanceof win.SVGElement || el.namespaceURI === 'http://www.w3.org/2000/svg') {
      const fill = cs.fill;
      const stroke = cs.stroke;
      if (fill && fill !== 'none') el.style.fill = fill;
      if (stroke && stroke !== 'none') el.style.stroke = stroke;
      el.style.opacity = cs.opacity;
      el.style.color = cs.color;
      el.removeAttribute('class');
      el.style.animation = 'none';
    }
  }
}

export async function captureViewport(
  theme: Theme,
  scale: number,
  maxTextureSize: number,
): Promise<Snapshot> {
  const t0 = performance.now();
  const key = layoutKey(scale);
  const width = document.documentElement.clientWidth;
  const height = document.documentElement.clientHeight;
  const scrollX = Math.round(window.scrollX);
  const scrollY = Math.round(window.scrollY);

  // Never exceed what the GPU can hold; the shader handles scale != canvas DPR.
  const safeScale = Math.min(scale, maxTextureSize / width, maxTextureSize / height);

  // Lazy-loaded: html2canvas is ~200 KB and only needed after first paint.
  const [{ default: html2canvas }, color] = await Promise.all([
    import('html2canvas'),
    import('./color'),
  ]);

  const canvas = await html2canvas(document.body, {
    scale: safeScale,
    backgroundColor: BACKGROUND[theme],
    x: scrollX,
    y: scrollY,
    width,
    height,
    scrollX: 0,
    scrollY: 0,
    windowWidth: width,
    windowHeight: height,
    logging: false,
    useCORS: true,
    onclone: (doc) => {
      cloneSurgery(doc, theme);
      rewriteCloneColors(doc, color.toRgba, color.hasUnsupportedColor);
      // Diagnostic: name any colour function the converter could not reach, so a
      // capture failure is debuggable instead of a bare html2canvas parse error.
      if (typeof console !== 'undefined' && console.warn) {
        const win = doc.defaultView ?? window;
        for (const el of doc.querySelectorAll('*')) {
          const cs = win.getComputedStyle(el);
          for (const prop of COLOR_PROPS) {
            const value = cs[prop as keyof CSSStyleDeclaration] as unknown as string;
            if (typeof value === 'string' && color.hasUnsupportedColor(value)) {
              console.warn(
                '[ink] unconverted colour in clone',
                el.tagName,
                el.className && typeof el.className === 'string' ? el.className : '',
                prop,
                value.slice(0, 240),
              );
            }
          }
        }
      }
    },
  });

  return { theme, canvas, scale: safeScale, key, scrollX, scrollY, ms: performance.now() - t0 };
}
