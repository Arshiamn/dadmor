/**
 * HeroAurora, dadmor hero concept 03: flowing aurora ribbons + light streaks.
 *
 * A standalone, dependency-free (React only) WebGL2 fullscreen-quad shader that
 * renders the NEON FIELD aurora behind the lion: layered translucent ribbon
 * bands (violet / lavender / vivid green) with bright glowing cores flowing
 * horizontally in S-curves, 2-3 razor-thin diagonal light streaks, and soft
 * bokeh dots, the look of `hero-logo-03-aurora.png`, not flat CSS gradients.
 *
 * Behaviour:
 *  - DPR capped at 1.5 (1 on coarse pointers / small screens).
 *  - Pauses when offscreen (IntersectionObserver) or tab hidden
 *    (visibilitychange); resumes on return. No rAF burn while invisible.
 *  - If the WebGL context is lost (GPU process crash, resource pressure),
 *    the canvas remounts and all GL state is rebuilt (up to 3 times, then
 *    it stays on the plain hero background rather than spinning).
 *  - `prefers-reduced-motion`: renders ONE static frame (time frozen) and
 *    never animates. Pointer parallax is also off in that mode.
 *  - Theme: colours are re-read from CSS variables `--color-primary`
 *    (violet) and `--color-live` (green), plus `--hero-bg` for the field,
 *    on mount and on every `data-theme` change on <html> (MutationObserver).
 *    Dark defaults are NEON FIELD (#8C80FF / #00FF41 on #0B0A14); light
 *    defaults are Pale Indigo (#4A3FD1 / #006B43 on #E9EBF7), softer.
 *  - Mobile lion clearing: on mobile viewports (max-width 767.98px, the
 *    site's own breakpoint) the ribbons are dimmed in a smooth radial
 *    falloff around the lion (measured live from `.lion-stack`), so the
 *    halftone dots read against the aurora; desktop is untouched. No box,
 *    no panel, no new colour, only quieter ribbons behind the lion.
 *  - Pointer parallax: bands and streaks shift at different depths against
 *    the pointer. Source priority: `pointerRef` prop > `--px`/`--py` CSS vars
 *    on the nearest `[data-hero]` ancestor (the site hero already sets these)
 *    > the component's own window pointermove listener. All values are
 *    normalised -1..1 and lerped for smoothness.
 *
 * DOM contract: render it as the bottom layer of the hero, absolutely
 * positioned, behind the lion and behind the text:
 *   <section class="hero" data-hero>
 *     <HeroAurora className="hero-aurora" />
 *     ... lion, text ...
 *   </section>
 * The canvas is `aria-hidden`, `pointer-events: none`.
 */

import { useEffect, useRef, useState } from 'react';

/** Normalised pointer, -1..1 on both axes. */
export interface HeroPointer {
  x: number;
  y: number;
}

export interface HeroAuroraProps {
  className?: string;
  style?: React.CSSProperties;
  /** Overall ribbon brightness, 0..1 (default 1). Light mode scales this down itself. */
  intensity?: number;
  /** Streak brightness, 0..1 (default 1). */
  streaks?: number;
  /** Shared pointer source. If omitted, the component resolves the pointer
   *  from `--px`/`--py` on the nearest `[data-hero]` ancestor, else tracks
   *  the window pointer itself. */
  pointerRef?: React.RefObject<HeroPointer | null>;
  /** Cap on device pixel ratio (default 1.5). */
  maxDpr?: number;
  /** Freeze the flow at this time (seconds), used by the reduced-motion
   *  path and by the proof harness. Default 7.3 (a good-looking frame). */
  staticTime?: number;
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

uniform vec2  uRes;
uniform float uTime;
uniform vec2  uPointer;   // -1..1, lerped
uniform vec3  uViolet;    // primary violet
uniform vec3  uLavender;  // bright lavender
uniform vec3  uGreen;     // live green
uniform vec3  uBg;
uniform float uIntensity;
uniform float uStreaks;
uniform float uLight;     // 0 = dark (additive), 1 = light (tint wash)
uniform vec2  uLionUv;    // lion centre in UV space (u = x, v = 1 - cssY)
uniform float uLionR;     // falloff radius, canvas-height units
uniform float uDim;       // 1 = dim the aurora behind the lion (mobile), 0 = off (desktop)

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(17.31, 9.17);
    a *= 0.5;
  }
  return v;
}

/* One ribbon band: an S-curved horizontal flow with a bright core and a
 * wide soft halo. Returns its additive colour contribution. */
vec3 ribbon(vec2 p, float baseY, float amp, float freq, float phase,
            float speed, float seed, vec3 col, float depth,
            float coreW, float haloW, float alpha) {
  // S-curve centreline: slow sine + domain-warped noise wobble.
  // Pointer shifts the flow horizontally too (parallax by depth).
  float px = p.x - uPointer.x * 0.03 * depth;
  float cy = baseY
    + amp * sin(px * freq + phase + uTime * speed)
    + amp * 0.9 * (fbm(vec2(px * 1.6 + seed * 13.7, uTime * 0.045 + seed * 7.0)) - 0.5)
    + uPointer.y * 0.022 * depth;
  float d = p.y - cy;
  // Brightness varies along the band, silk, not a uniform tube.
  float along = 0.55 + 0.45 * fbm(vec2(px * 2.4 + seed * 31.0, uTime * 0.03 + seed));
  float core = exp(-(d * d) / (2.0 * coreW * coreW));
  float halo = exp(-abs(d) / haloW);
  // A faint parallel sub-filament offset from the core, the layered silk
  // look of the sample (several fine lines per band, not one neon tube).
  float sub = exp(-abs(d - coreW * 7.0) / (haloW * 0.55)) * 0.35;
  float i = (core * 1.25 + halo * 0.35 + sub) * along * alpha;
  return col * i;
}

/* One razor-thin diagonal light streak. */
vec3 streak(vec2 p, float slope, float intercept, float wobAmp, float wobFreq,
           float phase, float speed, float depth, vec3 col, float alpha) {
  float px = p.x - uPointer.x * 0.05 * depth;
  float ly = slope * px + intercept
    + wobAmp * sin(px * wobFreq + phase + uTime * speed)
    + wobAmp * 0.6 * (fbm(vec2(px * 2.0 + phase, uTime * 0.05)) - 0.5)
    + uPointer.y * 0.03 * depth;
  float d = abs(p.y - ly);
  float along = 0.6 + 0.4 * fbm(vec2(px * 3.0 + phase * 5.0, uTime * 0.08));
  float core = exp(-d / 0.0011);
  float glow = exp(-d / 0.018) * 0.28;
  return col * (core * 1.25 + glow) * along * alpha;
}

void main() {
  vec2 uv = vUv;
  float aspect = uRes.x / uRes.y;
  vec2 p = vec2(uv.x * aspect, uv.y);
  float t = uTime;

  // --- mobile lion clearing: dim the ribbons behind the lion so the
  // halftone dots read. uDim is 1 on mobile, 0 on desktop (desktop is
  // pixel-identical to before). A smooth Gaussian falloff around the lion
  // centre, measured in canvas-height units so it tracks any phone size.
  // No box, no panel, no new colour: only the existing ribbons get
  // quieter behind the lion, and the aurora still flows around it. ---
  vec2 dp = vec2((uv.x - uLionUv.x) * aspect, uv.y - uLionUv.y);
  float fall = exp(-dot(dp, dp) / (2.0 * uLionR * uLionR));
  float dimF = 1.0 - uDim * 0.78 * fall;

  vec3 glow = vec3(0.0);

  // --- 7 ribbon bands, alternating violet / lavender / green --------------
  // More, finer bands than the first draft: the sample is silk, many thin
  // intertwined filaments, not a few thick neon tubes.
  vec3 c0 = ribbon(p, 0.13, 0.085, 2.4, 0.0, 0.055, 1.0, uViolet,   0.4, 0.007, 0.100, 0.85);
  vec3 c1 = ribbon(p, 0.25, 0.080, 2.6, 0.9, 0.048, 6.0, uLavender, 0.55, 0.005, 0.075, 0.70);
  vec3 c2 = ribbon(p, 0.36, 0.095, 2.1, 1.7, 0.042, 2.0, uLavender, 0.7, 0.007, 0.110, 0.95);
  vec3 c3 = ribbon(p, 0.52, 0.090, 2.7, 3.1, 0.063, 3.0, uGreen,    1.0, 0.006, 0.085, 0.62);
  vec3 c4 = ribbon(p, 0.63, 0.080, 2.5, 3.9, 0.052, 7.0, uGreen,    0.85, 0.005, 0.070, 0.55);
  vec3 c5 = ribbon(p, 0.74, 0.105, 2.2, 4.4, 0.048, 4.0, uViolet,   0.7, 0.008, 0.105, 0.90);
  vec3 c6 = ribbon(p, 0.89, 0.075, 2.9, 5.6, 0.058, 5.0, uLavender, 0.4, 0.006, 0.080, 0.70);
  // The lion clearing dims every band: the additive glow below, and the
  // light-mode tint wash that is derived from these same band colours,
  // so the field behind the lion calms down in both themes.
  c0 *= dimF; c1 *= dimF; c2 *= dimF; c3 *= dimF; c4 *= dimF; c5 *= dimF; c6 *= dimF;
  glow += c0 + c1 + c2 + c3 + c4 + c5 + c6;
  // Light-mode tint wash: blend the field toward each band colour by its
  // strength instead of adding light onto a pale background.
  vec3 tint = uBg;
  tint = mix(tint, uViolet,   clamp(dot(c0, vec3(0.333)) * 1.4, 0.0, 0.42));
  tint = mix(tint, uLavender, clamp(dot(c1, vec3(0.333)) * 1.4, 0.0, 0.36));
  tint = mix(tint, uLavender, clamp(dot(c2, vec3(0.333)) * 1.4, 0.0, 0.42));
  tint = mix(tint, uGreen,    clamp(dot(c3, vec3(0.333)) * 1.4, 0.0, 0.34));
  tint = mix(tint, uGreen,    clamp(dot(c4, vec3(0.333)) * 1.4, 0.0, 0.30));
  tint = mix(tint, uViolet,   clamp(dot(c5, vec3(0.333)) * 1.4, 0.0, 0.42));
  tint = mix(tint, uLavender, clamp(dot(c6, vec3(0.333)) * 1.4, 0.0, 0.34));

  // --- 3 razor streaks: white-violet, green, white-violet ----------------
  vec3 s0 = streak(p, -0.42, 0.98, 0.015, 3.0, 0.0, 0.10, 1.3,
                   mix(vec3(1.0), uViolet, 0.35), 0.95);
  vec3 s1 = streak(p,  0.30, 0.06, 0.012, 2.4, 2.0, 0.08, 1.0,
                   mix(vec3(1.0), uGreen, 0.30), 0.90);
  vec3 s2 = streak(p, -0.55, 1.18, 0.010, 3.6, 4.0, 0.12, 1.6,
                   mix(vec3(1.0), uLavender, 0.30), 0.70);
  vec3 streaks = (s0 + s1 + s2) * uStreaks * dimF;

  // --- soft bokeh dots -----------------------------------------------------
  vec2 g = p * vec2(6.0, 3.5);
  vec2 cell = floor(g);
  vec2 f = fract(g);
  float h = hash21(cell);
  vec2 centre = vec2(hash21(cell + 11.1), hash21(cell + 27.7));
  centre += 0.06 * vec2(sin(t * 0.11 + h * 40.0), cos(t * 0.09 + h * 31.0));
  float bd = length(f - centre);
  float br = 0.10 + 0.16 * hash21(cell + 3.3);
  float bokeh = smoothstep(br, br * 0.35, bd) * (0.05 + 0.09 * hash21(cell + 5.5));
  vec3 bokehCol = mix(uViolet, uGreen, step(0.72, hash21(cell + 9.9))) * bokeh;
  // A second, sparser layer of larger, dimmer dots.
  vec2 g2 = p * vec2(3.0, 2.0);
  vec2 cell2 = floor(g2);
  vec2 f2 = fract(g2);
  float h2 = hash21(cell2 + 51.0);
  vec2 centre2 = vec2(hash21(cell2 + 61.0), hash21(cell2 + 77.0));
  float bd2 = length(f2 - centre2);
  float bokeh2 = smoothstep(0.22, 0.05, bd2) * 0.045 * (0.5 + 0.5 * sin(t * 0.07 + h2 * 20.0));
  bokehCol += mix(uLavender, uViolet, step(0.5, h2)) * bokeh2;
  bokehCol *= dimF;

  // --- compose --------------------------------------------------------------
  vec3 darkCol = uBg + glow * uIntensity + streaks * uIntensity + bokehCol;
  vec3 lightCol = tint + streaks * 0.35 + bokehCol * 0.5;
  vec3 col = mix(darkCol, lightCol, uLight);

  // Gentle vignette so the field stays near-black at the corners.
  float vig = 1.0 - 0.32 * dot(uv - 0.5, uv - 0.5) * (1.0 - uLight * 0.7);
  col *= vig;

  fragColor = vec4(col, 1.0);
}
`;

// ---------------------------------------------------------------------------
// Colour helpers
// ---------------------------------------------------------------------------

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

function lighten(c: [number, number, number], amount: number): [number, number, number] {
  return c.map((v) => Math.min(1, v + (1 - v) * amount)) as [number, number, number];
}

function luminance(c: [number, number, number]): number {
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

interface ThemeColors {
  violet: [number, number, number];
  lavender: [number, number, number];
  green: [number, number, number];
  bg: [number, number, number];
  light: number;
}

function readTheme(): ThemeColors {
  const root = document.documentElement;
  const cs = getComputedStyle(root);
  const isLight = root.getAttribute('data-theme') === 'light';
  const violet = parseCssColor(
    cs.getPropertyValue('--color-primary'),
    isLight ? [0x4a / 255, 0x3f / 255, 0xd1 / 255] : [0x8c / 255, 0x80 / 255, 0xff / 255],
  );
  const green = parseCssColor(
    cs.getPropertyValue('--color-live'),
    isLight ? [0x00 / 255, 0x6b / 255, 0x43 / 255] : [0x00 / 255, 0xff / 255, 0x41 / 255],
  );
  const bg = parseCssColor(
    cs.getPropertyValue('--hero-bg') || cs.getPropertyValue('--color-bg'),
    isLight ? [0xe9 / 255, 0xeb / 255, 0xf7 / 255] : [0x0b / 255, 0x0a / 255, 0x14 / 255],
  );
  // If the page background is light but data-theme was never set, trust the bg.
  const light = isLight || luminance(bg) > 0.5 ? 1 : 0;
  return { violet, lavender: lighten(violet, 0.35), green, bg, light };
}

// ---------------------------------------------------------------------------
// Pointer resolution.
// ---------------------------------------------------------------------------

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

export default function HeroAurora({
  className,
  style,
  intensity = 1,
  streaks = 1,
  pointerRef,
  maxDpr = 1.5,
  staticTime = 7.3,
}: HeroAuroraProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // Remount key: if the WebGL context is lost (GPU process crash, resource
  // pressure, it happens on real devices too), the canvas is replaced with
  // a fresh one and the effect re-runs, rebuilding all GL state. After 3
  // consecutive losses we stop remounting and leave the plain hero
  // background rather than spinning.
  const [glKey, setGlKey] = useState(0);
  const lostCount = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      lostCount.current += 1;
      if (lostCount.current <= 3) setGlKey((k) => k + 1);
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });
    if (!gl) return; // No WebGL2: the hero keeps its plain background. Nothing to show.

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const dprCap = Math.min(window.devicePixelRatio || 1, coarse ? 1 : maxDpr);

    // --- compile -------------------------------------------------------------
    const compile = (type: number, src: string) => {
      const sh = gl.createShader(type)!;
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn('[HeroAurora] shader error:', gl.getShaderInfoLog(sh));
        return null;
      }
      return sh;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn('[HeroAurora] link error:', gl.getProgramInfoLog(prog));
      return;
    }
    gl.useProgram(prog);

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const U = {
      res: gl.getUniformLocation(prog, 'uRes'),
      time: gl.getUniformLocation(prog, 'uTime'),
      pointer: gl.getUniformLocation(prog, 'uPointer'),
      violet: gl.getUniformLocation(prog, 'uViolet'),
      lavender: gl.getUniformLocation(prog, 'uLavender'),
      green: gl.getUniformLocation(prog, 'uGreen'),
      bg: gl.getUniformLocation(prog, 'uBg'),
      intensity: gl.getUniformLocation(prog, 'uIntensity'),
      streaks: gl.getUniformLocation(prog, 'uStreaks'),
      light: gl.getUniformLocation(prog, 'uLight'),
      lionUv: gl.getUniformLocation(prog, 'uLionUv'),
      lionR: gl.getUniformLocation(prog, 'uLionR'),
      dim: gl.getUniformLocation(prog, 'uDim'),
    };

    // --- theme ---------------------------------------------------------------
    const applyTheme = () => {
      const th = readTheme();
      gl.uniform3fv(U.violet, th.violet);
      gl.uniform3fv(U.lavender, th.lavender);
      gl.uniform3fv(U.green, th.green);
      gl.uniform3fv(U.bg, th.bg);
      gl.uniform1f(U.light, th.light);
      // Light mode: ribbons are a wash, so keep them present but softer.
      gl.uniform1f(U.intensity, intensity * (th.light ? 0.85 : 1));
      gl.uniform1f(U.streaks, streaks * (th.light ? 0.55 : 1));
    };
    applyTheme();
    const themeObs = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.type === 'attributes' && (m.attributeName === 'data-theme' || m.attributeName === 'style')) {
          applyTheme();
          render(staticTime); // repaint immediately on theme change
        }
      }
    });
    themeObs.observe(document.documentElement, { attributes: true });

    // --- mobile lion clearing ------------------------------------------------
    // On mobile the foil is hidden, so the halftone-dot lion sits directly
    // on the flowing aurora and is hard to read. The shader dims the
    // ribbons in a smooth radial falloff around the lion (uDim = 1 on
    // mobile, 0 on desktop). The lion centre is measured live from the
    // `.lion-stack` element relative to this canvas, so it tracks any
    // phone size, orientation, or layout shift; the radius is 1.5x the
    // lion half-width in canvas-height units, so the fade extends just
    // past the lion's edge. Desktop is untouched (uDim = 0).
    const MOBILE_Q = '(max-width: 767.98px)';
    const mobileMq = window.matchMedia(MOBILE_Q);
    const updateLion = () => {
      if (disposed) return;
      const lion = document.querySelector('.lion-stack') as HTMLElement | null;
      const cr = canvas.getBoundingClientRect();
      if (!lion || cr.width === 0 || cr.height === 0) {
        gl.uniform1f(U.dim, 0);
        return;
      }
      const lr = lion.getBoundingClientRect();
      const cx = (lr.left + lr.width / 2 - cr.left) / cr.width;
      const cy = (lr.top + lr.height / 2 - cr.top) / cr.height;
      gl.uniform2f(U.lionUv, cx, 1 - cy);
      gl.uniform1f(U.lionR, Math.max(0.05, (lr.width / 2 / cr.height) * 1.5));
      gl.uniform1f(U.dim, mobileMq.matches ? 1 : 0);
    };
    const onBreakpoint = () => {
      updateLion();
      render(timeNow());
    };
    mobileMq.addEventListener('change', onBreakpoint);
    window.addEventListener('resize', onBreakpoint);
    if (document.fonts) document.fonts.ready.then(updateLion).catch(() => {});
    // No immediate call here: updateLion reads `disposed` / `timeNow`,
    // declared below; it is called at mount after resize() in the sizing
    // section, and on every canvas resize via the ResizeObserver.

    // --- pointer ---------------------------------------------------------------
    const pointer: HeroPointer = { x: 0, y: 0 };
    const target: HeroPointer = { x: 0, y: 0 };
    let heroEl: HTMLElement | null = null;
    let raf = 0;
    let running = false;
    let visible = true;
    let disposed = false;
    let start = performance.now();
    let timeOffset = staticTime; // resume from here after a pause, no jump

    const onPointerMove = (e: PointerEvent) => {
      target.x = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      target.y = Math.max(-1, Math.min(1, -((e.clientY / window.innerHeight) * 2 - 1)));
    };

    if (!pointerRef) {
      heroEl = findHeroEl(canvas.parentElement);
      // If the hero sets --px/--py itself we read them per frame (no listener).
      // Otherwise track the window pointer.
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

    // --- sizing ------------------------------------------------------------------
    const resize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (w === 0 || h === 0) return;
      const cw = Math.round(w * dprCap);
      const ch = Math.round(h * dprCap);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
        gl.viewport(0, 0, cw, ch);
      }
      gl.uniform2f(U.res, cw, ch);
    };
    resize();
    updateLion(); // lion clearing uniforms (mobile) + desktop uDim = 0
    const ro = new ResizeObserver(() => {
      resize();
      updateLion();
      render(timeNow());
    });
    ro.observe(canvas);

    // --- render loop ---------------------------------------------------------------
    const timeNow = () => (performance.now() - start) / 1000;

    const render = (t: number) => {
      resize();
      gl.uniform1f(U.time, t);
      gl.uniform2f(U.pointer, pointer.x, pointer.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = () => {
      if (disposed) return;
      const t = timeNow();
      // Lerp pointer toward its target (buttery, no jitter).
      readPointerTarget();
      pointer.x += (target.x - pointer.x) * 0.08;
      pointer.y += (target.y - pointer.y) * 0.08;
      render(t);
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
    io.observe(canvas);
    const onVisibility = () => {
      if (reduced) return;
      if (document.hidden) stopLoop();
      else if (visible) startLoop();
    };
    document.addEventListener('visibilitychange', onVisibility);

    if (reduced) {
      // One static frame, no loop, no pointer parallax.
      render(staticTime);
    } else {
      startLoop();
    }

    return () => {
      disposed = true;
      stopLoop();
      io.disconnect();
      ro.disconnect();
      themeObs.disconnect();
      mobileMq.removeEventListener('change', onBreakpoint);
      window.removeEventListener('resize', onBreakpoint);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
    // Re-run when the canvas is remounted after a context loss.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [glKey]);

  return (
    <canvas
      key={glKey}
      ref={canvasRef}
      aria-hidden="true"
      className={className}
      style={{ display: 'block', width: '100%', height: '100%', pointerEvents: 'none', ...style }}
    />
  );
}
