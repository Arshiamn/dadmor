/* Scroll story, motion half, GSAP + ScrollTrigger + Lenis + Anime.js.
   This module is a separate chunk, dynamic-imported by scroll-story.ts
   as soon as the first content has painted, so none of the animation
   engines are parsed or executed on the critical path (performance
   order 2026-12-03: the site must come up at full speed on the weakest
   phones first; the motion then starts over the already-visible page,
   exactly as it did when everything was one bundle, just a beat
   later, and early enough that the hero pin is armed before the
   reader scrolls, never dropped on them mid-scroll). The
   dependency-free half of the scroll story (progress rail, scroll
   reveal, boot sweep, card tilt) lives in scroll-story.ts and still
   runs immediately.
   - Lenis smooth scroll (lerp 0.2, v26) driven by the GSAP ticker.
   - Hero pin (desktop): the hero stays while its text rises out and
     the lion grows; on mobile the hero simply fades (no pin).
   - Section titles: Anime.js word flip-in + hero eyebrow scramble
     (anime-fx.ts).
   Reduced motion never reaches this module: scroll-story.ts returns
   before scheduling the import. */
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { initAnimeFx } from './anime-fx'
import { lenisRef, lenisScrollSubs } from './lenis-ref'

gsap.registerPlugin(ScrollTrigger)

export function setupScrollStoryMotion(): () => void {
  // v26 (2026-11-06, performance, owner order: the landing page felt
  // heavy, scrolling stuck and jumped): lerp 0.16 -> 0.2. A higher lerp
  // follows the wheel more closely, so scrolling feels less laggy / less
  // like the page is stuck and then jumping. The smooth-scroll feel is
  // kept. The bigger win is the hero canvas moving to GPU shaders
  // (HeroCanvas.tsx), which frees the main thread Lenis runs on.
  const lenis = new Lenis({ smoothWheel: true, lerp: 0.2 })
  lenisRef.current = lenis
  lenis.on('scroll', () => {
    ScrollTrigger.update()
    lenisScrollSubs.forEach((fn) => fn())
  })
  const raf = (time: number) => lenisRef.current?.raf(time * 1000)
  gsap.ticker.add(raf)
  gsap.ticker.lagSmoothing(0)

  // Pause the ticker while the tab is hidden (2026-12-09 hero perf fix):
  // a hidden tab needs no smooth scroll or ScrollTrigger work, and a
  // throttled rAF would otherwise wake the main thread for nothing.
  // Resumed on visibility. (A visible-idle pause was deliberately not
  // added: the scrub pin reads the ticker, and pausing it mid-scroll
  // would leave stale pin state; the idle-frame cost of lenis.raf is
  // a few number ops.)
  let tickerRunning = true
  const onVisibility = () => {
    if (document.hidden) {
      if (tickerRunning) {
        gsap.ticker.remove(raf)
        tickerRunning = false
      }
    } else if (!tickerRunning) {
      gsap.ticker.add(raf)
      tickerRunning = true
    }
  }
  document.addEventListener('visibilitychange', onVisibility)

  const ctx = gsap.context(() => {
    const isDesktop = window.innerWidth >= 768
    const hero = document.querySelector('.hero')
    /* Never displace a hero the reader has already scrolled past
       (owner report, 2026-12-03: while scrolling, the hero suddenly
       shifted down and its text vanished). This chunk arms after the
       first paint; if the reader is already beyond the hero's pin
       start when it lands, creating the pin (or the mobile scrub
       fade) would apply the scrolled state in a single frame, the
       pin snapped the hero 295px back to the top of the viewport in
       the measured repro, and the fade cut the text to 6% opacity at
       once. Past the hero, the effects simply stay off for this page
       view: the hero scrolls away naturally, exactly as it did
       before the chunk arrived, and nothing moves. */
    const heroDocTop = hero ? hero.getBoundingClientRect().top + window.scrollY : 0
    const pastHero = hero ? window.scrollY > heroDocTop + 4 : false
    if (hero && !pastHero) {
      // Hero pin + text exit (desktop); fade only on mobile.
      if (isDesktop) {
        // v12 (owner order 2026-11-06): as the text exits, the lion
        // also slides to the MIDDLE of the hero block. The offset is
        // the distance between the hero's centre and the lion's
        // centre; it is recomputed on refresh (resize / language
        // switch flips it in RTL/LTR because getBoundingClientRect
        // is layout-aware). The tilt stays on .lion-stack (a child),
        // so it never fights this x + scale on .hero-lion.
        const lionCenterX = () => {
          const h = document.querySelector('.hero') as HTMLElement | null
          const l = document.querySelector('.hero-lion') as HTMLElement | null
          if (!h || !l) return 0
          const hr = h.getBoundingClientRect()
          const lr = l.getBoundingClientRect()
          return hr.left + hr.width / 2 - (lr.left + lr.width / 2)
        }
        gsap
          .timeline({
            scrollTrigger: {
              trigger: hero,
              start: 'top top',
              end: '+=55%',
              scrub: 0.9,
              pin: true,
              anticipatePin: 1,
              invalidateOnRefresh: true,
            },
          })
          .to('.hero-text', { y: -80, opacity: 0, ease: 'none' }, 0)
          // fromTo (v13): the old .to() recorded the lion's CURRENT scale
          // as its start, at setup the entrance left .hero-lion at
          // scale 0.92, so at rest it rendered 331px instead of the
          // 360px box (v12 QA + a live Playwright measurement). The pin
          // now starts explicitly at scale 1.
          .fromTo('.hero-lion', { scale: 1, x: 0 }, { scale: 1.12, x: lionCenterX, ease: 'none' }, 0)
      } else {
        gsap.to('.hero-text', {
          y: -40,
          opacity: 0,
          ease: 'none',
          scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
        })
      }
    }

    // Section h2s are handled by Anime.js (anime-fx.ts): word-level
    // kinetic flip-in on scroll-enter. The GSAP word reveal that lived
    // here was removed 2026-11-06 (owner order: animejs research),
    // Anime.js splitText + stagger is the livelier entrance, and the
    // eyebrow scramble lives there too.

    // E5 scroll-velocity headline warp, REMOVED in v26 (2026-11-06,
    // performance, owner order). It set an SVG feDisplacementMap filter
    // on the h1 and re-rendered that filter on every scroll frame,
    // which is expensive (notably on iOS Safari) for a max-4px wobble
    // on one heading, and it fought the smooth scroll it was meant to
    // dress up. The filter def in App.tsx is now unused; the h1 gets
    // no filter. (It used to warp every h2 too, and during the scroll
    // fade-in the filter + opacity transition rendered a
    // chromatic-aberration double-vision on headings, QA 2026-11-05.)
  })

  // Anime.js effects: eyebrow scramble + h2 word flip-in (anime-fx.ts).
  // Runs per page like the rest of this setup. v20 (2026-11-06): its
  // cleanup must NOT revert() the split text, revert() restores the
  // innerHTML from split time (the OLD language), and the cleanup runs
  // after React has set the NEW language's text, so it overwrote the
  // new headings with the old ones until a refresh. The cleanup only
  // disconnects the observer now; see anime-fx.ts.
  const animeCleanup = initAnimeFx()

  return () => {
    ctx.revert()
    animeCleanup()
    document.removeEventListener('visibilitychange', onVisibility)
    gsap.ticker.remove(raf)
    lenis.destroy()
    if (lenisRef.current === lenis) lenisRef.current = null
  }
}
