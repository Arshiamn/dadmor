/**
 * Ink tunables for dadmor. Defaults are the reference's (1.4 s spread,
 * power3.out — see transition.ts); only the pigment rim is dadmor's own.
 */

/** Seconds for the spread (before the 150 ms fade). */
export const INK_DURATION_S = 1.4;
/** Fade from the last ink frame onto the live DOM, seconds. */
export const INK_FADE_OUT_S = 0.15;
/** CSS colour cross-fade used without WebGL2 or before snapshots are ready. */
export const CSS_FADE_S = 0.45;

/** Live-tunable look of the ink (fixed values in this port — no demo panel). */
export const inkParams = {
  duration: INK_DURATION_S,
  /** Tendril reach multiplier, 0 = clean blob. */
  tendril: 1,
  /** Noise frequency multiplier: lower = bigger, lazier shapes. */
  noiseScale: 1,
  /** Frontier half-width in CSS px. */
  softness: 1.4,
  /** Speed at which the shape evolves during the spread. */
  drift: 1,
  /** Global playback rate. */
  timeScale: 1,
} as const;

/**
 * Pigment colour pooled at the frontier, keyed by the theme being revealed.
 * The reference uses near-black for dark / near-white for light — a touch
 * denser/brighter than the page background, so the rim reads as pooled
 * pigment, not a flat edge. Dadmor's are the same idea in NEON FIELD hues:
 * dark reveals onto #0B0A14, so the rim is a deep indigo-black a touch
 * denser than the page; light reveals onto Pale Indigo #E9EBF7, so the
 * rim is a touch brighter/bluer than the paper.
 */
export const RIM_COLOR = {
  dark: [0.03, 0.02, 0.08],
  light: [0.97, 0.975, 1.0],
} as const;
