/**
 * CSS Color 4 -> rgba() conversion for html2canvas.
 *
 * Why this file exists: dadmor's CSS uses color-mix() everywhere. Chrome
 * serializes a *resolved* color-mix() in computed styles as the CSS Color 4
 * `color(srgb r g b / a)` function — and html2canvas 1.4.1 only parses
 * rgb()/rgba()/hsl()/hsla(). A single unresolved `color(` in any computed
 * background/border/text colour throws the WHOLE capture ("Attempting to
 * parse an unsupported color function"). Measured on the home page:
 * 96 occurrences, all `color(srgb ...)` — and one of them kills every
 * capture before a single pixel is painted.
 *
 * Fix (in capture.ts's onclone): read each cloned element's computed style,
 * rewrite every unsupported colour function to rgba() and set it inline, so
 * html2canvas only ever sees functions it parses. This module is pure
 * string/number math — no DOM — so it is unit-testable in isolation.
 */

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** Linear-light -> sRGB gamma encode. */
function linToSrgb(v: number): number {
  const c = clamp01(v);
  return c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055;
}

/** sRGB gamma-encoded (0..1) -> linear-light. */
function srgbToLin(v: number): number {
  const c = clamp01(v);
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function toRgbaString(r: number, g: number, b: number, a: number): string {
  const q = (v: number): number => Math.round(clamp01(v) * 255);
  const alpha = Math.round(clamp01(a) * 1000) / 1000;
  return `rgba(${q(r)}, ${q(g)}, ${q(b)}, ${alpha})`;
}

/** One numeric component: "0.55" | "55%" | "none" (treated as 0). Values are 0..1. */
function num(token: string | undefined): number {
  if (token === undefined || token === 'none') return 0;
  const t = token.trim();
  if (t.endsWith('%')) return parseFloat(t) / 100;
  return parseFloat(t);
}

/** Split a colour function's argument list on spaces and "/". */
function parts(inner: string): { channels: string[]; alpha: string | undefined } {
  const [main, alphaPart] = inner.split('/');
  const channels = (main ?? '').trim().split(/\s+/).filter(Boolean);
  const alpha = alphaPart === undefined ? undefined : alphaPart.trim().split(/\s+/)[0];
  return { channels, alpha };
}

function alphaOf(alpha: string | undefined): number {
  if (alpha === undefined) return 1;
  const t = alpha.trim();
  return t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t);
}

/** color(srgb r g b [/ a]) — the resolved form of every color-mix() on this site.
 * `inner` is the channel list WITHOUT the "srgb" prefix (the caller strips it). */
function colorSrgb(inner: string): string | null {
  const { channels, alpha } = parts(inner);
  if (channels.length < 3) return null;
  return toRgbaString(num(channels[0]), num(channels[1]), num(channels[2]), alphaOf(alpha));
}

/** color(display-p3 r g b [/ a]) — linearize, P3->sRGB matrix, re-encode.
 * `inner` is the channel list WITHOUT the "display-p3" prefix. */
function colorDisplayP3(inner: string): string | null {
  const { channels, alpha } = parts(inner);
  if (channels.length < 3) return null;
  const r = srgbToLin(num(channels[0]));
  const g = srgbToLin(num(channels[1]));
  const b = srgbToLin(num(channels[2]));
  const lr = 2.493496911941425 * r - 0.9313836179191239 * g - 0.40271078445071684 * b;
  const lg = -0.8294889699595747 * r + 1.7626640603183463 * g + 0.023624685841943577 * b;
  const lb = 0.03584583024378447 * r - 0.07617238926804182 * g + 0.9568845240076872 * b;
  return toRgbaString(linToSrgb(lr), linToSrgb(lg), linToSrgb(lb), alphaOf(alpha));
}

function oklabToRgba(l: number, a: number, b: number, alpha: number): string {
  const l_ = Math.pow(l + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m_ = Math.pow(l - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s_ = Math.pow(l - 0.0894841775 * a - 1.2914855480 * b, 3);
  const lr = 4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_;
  const lg = -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_;
  const lb = -0.0041960863 * l_ - 0.7034186147 * m_ + 1.7076147010 * s_;
  return toRgbaString(linToSrgb(lr), linToSrgb(lg), linToSrgb(lb), alpha);
}

/** oklch(l c h [/ a]) and oklab(l a b [/ a]). */
function oklchOrOklab(inner: string, isCh: boolean): string | null {
  const { channels, alpha } = parts(inner);
  if (channels.length < 3) return null;
  const l = num(channels[0]);
  if (isCh) {
    const c = num(channels[1]);
    const h = ((parseFloat(channels[2] ?? '0') % 360) + 360) % 360;
    const rad = (h * Math.PI) / 180;
    return oklabToRgba(l, c * Math.cos(rad), c * Math.sin(rad), alphaOf(alpha));
  }
  return oklabToRgba(l, num(channels[1]), num(channels[2]), alphaOf(alpha));
}

/** hwb(h w b [/ a]) — via HSV: v = 1 - b, s = 1 - w/v. */
function hwb(inner: string): string | null {
  const { channels, alpha } = parts(inner);
  if (channels.length < 3) return null;
  let h = parseFloat(channels[0] ?? '0') % 360;
  if (h < 0) h += 360;
  const w = clamp01(num(channels[1]));
  const b = clamp01(num(channels[2]));
  if (w + b >= 1) {
    const gray = w / (w + b);
    return toRgbaString(gray, gray, gray, alphaOf(alpha));
  }
  const v = 1 - b;
  const s = v === 0 ? 0 : 1 - w / v;
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0;
  let g = 0;
  let bl = 0;
  if (h < 60) [r, g, bl] = [c, x, 0];
  else if (h < 120) [r, g, bl] = [x, c, 0];
  else if (h < 180) [r, g, bl] = [0, c, x];
  else if (h < 240) [r, g, bl] = [0, x, c];
  else if (h < 300) [r, g, bl] = [x, 0, c];
  else [r, g, bl] = [c, 0, x];
  return toRgbaString(r + m, g + m, bl + m, alphaOf(alpha));
}

/**
 * Replaces every unsupported colour function in a computed CSS value with
 * an equivalent rgba(). Supported inputs: color(srgb …), color(display-p3 …),
 * oklch(…), oklab(…), hwb(…). lab()/lch() are NOT converted (not present in
 * this site's computed styles — if one ever appears the capture falls back
 * to the CSS cross-fade instead of throwing mid-render).
 */
export function toRgba(value: string): string {
  let out = value;
  // color(srgb …) / color(display-p3 …) — balanced-paren match, no nesting inside.
  out = out.replace(/color\(\s*(srgb|display-p3)\s+([^)]*)\)/g, (_m, space: string, inner: string) =>
    space === 'srgb' ? (colorSrgb(inner) ?? _m) : (colorDisplayP3(inner) ?? _m),
  );
  out = out.replace(/oklch\(\s*([^)]*)\)/g, (_m, inner: string) => oklchOrOklab(inner, true) ?? _m);
  out = out.replace(/oklab\(\s*([^)]*)\)/g, (_m, inner: string) => oklchOrOklab(inner, false) ?? _m);
  out = out.replace(/hwb\(\s*([^)]*)\)/g, (_m, inner: string) => hwb(inner) ?? _m);
  return out;
}

/** Fast pre-check: does this computed value contain anything html2canvas can't parse? */
export function hasUnsupportedColor(value: string): boolean {
  return /color\(|oklch\(|oklab\(|hwb\(/.test(value);
}
