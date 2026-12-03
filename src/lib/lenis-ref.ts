import type Lenis from 'lenis'

/* Shared handle to the Lenis instance, kept dependency-free so the
   light shell (App, scroll-story) can reach it without importing the
   heavy motion chunk (GSAP + ScrollTrigger + Lenis + Anime.js), which
   loads after first paint (see scroll-story.ts). The motion chunk
   (scroll-story-impl.ts) sets this on init and clears it on teardown.
   Scroll listeners that must also fire on Lenis-driven scrolls (the
   progress rail) subscribe through lenisScrollSubs; the impl fans its
   lenis scroll events out to them. */
export const lenisRef: { current: Lenis | null } = { current: null }

export function getLenis(): Lenis | null {
  return lenisRef.current
}

export const lenisScrollSubs = new Set<() => void>()
