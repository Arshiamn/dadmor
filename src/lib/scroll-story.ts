/* Scroll story, light half. Everything here is dependency-free and
   runs immediately, exactly as it did when the scroll story was one
   module:
   - Scroll progress: 12-dot vertical rail, lit as you scroll.
   - E2 boot sweep: a 2px scanline over the hero once per load.
   - E6 work-card tilt (fine pointer only, max 5 deg) + foil vars.
   - Scroll fade-in: sections fade in on viewport enter
     (IntersectionObserver; the hidden state is applied by JS only, so
     without JS everything stays visible).
   The heavy half (Lenis smooth scroll, GSAP ScrollTrigger hero pin,
   Anime.js title effects) lives in scroll-story-impl.ts and is
   dynamic-imported as soon as the first content has painted, so the
   animation engines never sit on the critical path (performance
   order 2026-12-03) but are armed before the reader starts
   scrolling. It starts over the already-visible page; on capable
   devices the motion itself is unchanged.
   Reduced motion: everything skipped, content stays visible. */
import { useEffect } from 'react'
import { getLenis, lenisScrollSubs } from './lenis-ref'

export function scrollToTopImmediate() {
  const lenis = getLenis()
  if (lenis) lenis.scrollTo(0, { immediate: true })
  else window.scrollTo(0, 0)
}

export function useScrollStory(dep: string) {
  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!dep) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    // E2 boot sweep: a 2px scanline over the hero once per load.
    const hero = document.querySelector('.hero')
    let sweepTimer: number | undefined
    if (hero) {
      const sweep = hero.querySelector('.hero-boot-sweep') as HTMLElement | null
      if (sweep) {
        sweepTimer = window.setTimeout(() => {
          sweep.style.setProperty('--hero-h', `${(hero as HTMLElement).offsetHeight}px`)
          sweep.classList.add('run')
        }, 700)
      }
    }

    // Scroll progress: 12-dot vertical line, lights up as you scroll.
    const progress = document.querySelector('[data-progress]') as HTMLElement | null
    let progressCleanup: (() => void) | null = null
    if (progress) {
      const DOTS = 12
      const dots: HTMLSpanElement[] = []
      progress.innerHTML = ''
      for (let i = 0; i < DOTS; i++) {
        const dp = document.createElement('span')
        dp.className = 'prog-dot'
        dp.style.opacity = '0.25'
        progress.appendChild(dp)
        dots.push(dp)
      }
      let ticking = false
      const paint = () => {
        ticking = false
        const h = document.documentElement.scrollHeight - window.innerHeight
        const ratio = h > 0 ? Math.min(1, window.scrollY / h) : 0
        progress.classList.toggle('visible', window.scrollY > 80)
        /* The footer is the end of the page for the reader: once any part
           of the (tall) footer is in view, the last dot is lit. A fixed
           48px threshold left it dark while the footer was already on
           screen. (The other half of this bug was the rail's ::before /
           ::after pseudo-dots in legacy.css, always dim, so the bottom
           dot could never light. They are removed; the rail is exactly
           the 12 JS-controlled dots.) */
        const footer = document.querySelector('footer')
        const fh = footer ? footer.getBoundingClientRect().height + 24 : 48
        const nearBottom =
          window.innerHeight + window.scrollY >=
          document.documentElement.scrollHeight - Math.max(48, fh)
        const lit = nearBottom || ratio >= 0.97 ? DOTS : Math.round(ratio * DOTS)
        dots.forEach((d, idx) => {
          d.style.opacity = idx < lit ? '1' : '0.25'
        })
      }
      const onScrollProgress = () => {
        if (!ticking) {
          ticking = true
          window.requestAnimationFrame(paint)
        }
      }
      window.addEventListener('scroll', onScrollProgress, { passive: true })
      // Lenis drives the scroll once the motion chunk lands, so paint on
      // its scroll events too (the native event can lag during smooth
      // scrolling), and on resize, the mobile toolbar changes
      // innerHeight and scrollHeight.
      lenisScrollSubs.add(onScrollProgress)
      window.addEventListener('resize', onScrollProgress)
      paint()
      progressCleanup = () => {
        window.removeEventListener('scroll', onScrollProgress)
        window.removeEventListener('resize', onScrollProgress)
        lenisScrollSubs.delete(onScrollProgress)
      }
    }

    // E6: work-card tilt (fine pointer only). The tilt also drives the
    // holographic foil (v5.css .work-item::before): --fx/--fy move the
    // foil gradient with the rotation, so the card reads as foil when
    // it turns.
    // 2026-12-09 hero perf fix: one rAF-throttled write per card, rects
    // cached and invalidated on scroll/resize (they are viewport-
    // relative, so any scroll moves them). Pointer events only record
    // the latest position; getBoundingClientRect is never read per event.
    let tiltCleanup: (() => void) | null = null
    if (window.matchMedia('(pointer: fine)').matches) {
      type TiltState = {
        rect: DOMRect | null
        dirty: boolean
        raf: number
        latest: MouseEvent | null
      }
      const states: TiltState[] = []
      const invalidateTiltRects = () => {
        for (const s of states) s.dirty = true
      }
      window.addEventListener('scroll', invalidateTiltRects, { passive: true })
      window.addEventListener('resize', invalidateTiltRects)
      document.querySelectorAll('.work-item').forEach((card) => {
        const c = card as HTMLElement
        c.classList.add('tilt')
        const state: TiltState = { rect: null, dirty: true, raf: 0, latest: null }
        states.push(state)
        const apply = () => {
          state.raf = 0
          const e = state.latest
          if (!e) return
          state.latest = null
          if (!state.rect || state.dirty) {
            state.rect = c.getBoundingClientRect()
            state.dirty = false
          }
          const r = state.rect
          const px = (e.clientX - r.left) / r.width - 0.5
          const py = (e.clientY - r.top) / r.height - 0.5
          c.style.transform = `perspective(700px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg)`
          c.style.setProperty('--fx', `${((px + 0.5) * 100).toFixed(1)}%`)
          c.style.setProperty('--fy', `${((py + 0.5) * 100).toFixed(1)}%`)
        }
        const onMove = (e: MouseEvent) => {
          state.latest = e
          if (!state.raf) state.raf = requestAnimationFrame(apply)
        }
        const onEnter = () => {
          state.rect = c.getBoundingClientRect()
          state.dirty = false
        }
        const onLeave = () => {
          if (state.raf) {
            cancelAnimationFrame(state.raf)
            state.raf = 0
          }
          state.latest = null
          c.style.transform = ''
        }
        c.addEventListener('mousemove', onMove)
        c.addEventListener('mouseenter', onEnter)
        c.addEventListener('mouseleave', onLeave)
      })
      tiltCleanup = () => {
        window.removeEventListener('scroll', invalidateTiltRects)
        window.removeEventListener('resize', invalidateTiltRects)
        for (const s of states) {
          if (s.raf) cancelAnimationFrame(s.raf)
        }
      }
    }

    // Scroll fade-in (owner order 2026-11-05 22:32): every section, text
    // and block fades in as it enters the viewport. IntersectionObserver,
    // so it costs nothing while idle. The hidden state is applied by JS
    // only, without JS (or with reduced motion, handled by the early
    // return above) everything stays visible. h2s are excluded: Anime.js
    // (anime-fx.ts) reveals them word by word. Hero descendants are excluded:
    // the hero has its own entrance choreography.
    let revealCleanup: (() => void) | null = null
    {
      const els = Array.from(
        document.querySelectorAll(
          'main p, main li, main .service-row, main .tool-row, main .work-item, main .find-card, main table, main form, main .tool-app, main .faq-item, main blockquote, main .contact-side, main .home-faq-grid > *'
        )
      ).filter((el) => !el.closest('.hero')) as HTMLElement[]
      const seen = new Set(els)
      const io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (e.isIntersecting) {
              ;(e.target as HTMLElement).classList.add('in')
              io.unobserve(e.target)
            }
          }
        },
        { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
      )
      for (const el of els) {
        // Small cascade: siblings enter a beat apart, capped at 240ms.
        const parent = el.parentElement
        if (parent) {
          const sibs = Array.from(parent.children).filter((c) => seen.has(c as HTMLElement))
          const idx = sibs.indexOf(el)
          if (idx > 0) el.style.transitionDelay = `${Math.min(idx * 60, 240)}ms`
        }
        el.classList.add('reveal')
        io.observe(el)
      }
      revealCleanup = () => io.disconnect()
    }

    // Heavy motion (Lenis + GSAP + Anime.js): imported as soon as the
    // first content has painted, so it never competes with first
    // paint or LCP, but also never lands minutes later. The first
    // version waited for window load + an idle callback; on a real
    // connection that set the pin and the smooth scroll up long after
    // the reader had started scrolling, and the late setup visibly
    // yanked the hero back into place mid-scroll (owner report,
    // 2026-12-03: the hero "is dragged down" while scrolling). A
    // buffered paint observer fires immediately for an already-
    // painted prerendered page; a 1600ms backstop covers browsers
    // without the paint API. The import is module-cached, so page
    // changes after the first one set the motion up immediately.
    // (scroll-story-impl additionally refuses to arm the hero pin /
    // fade when the reader is already past the hero, so even a late
    // setup can no longer displace it.)
    let motionCleanup: (() => void) | null = null
    let cancelled = false
    let motionPo: PerformanceObserver | null = null
    let motionTimer: number | undefined
    let motionStarted = false
    const motionEvents = ['scroll', 'touchstart', 'pointerdown', 'keydown'] as const
    const startMotion = () => {
      if (cancelled || motionStarted) return
      motionStarted = true
      if (motionTimer !== undefined) window.clearTimeout(motionTimer)
      if (motionPo) motionPo.disconnect()
      motionEvents.forEach((ev) => window.removeEventListener(ev, startMotion))
      void import('./scroll-story-impl')
        .then((m) => {
          if (cancelled) return
          motionCleanup = m.setupScrollStoryMotion()
        })
        .catch(() => {
          /* Motion is an enhancement; the page stays fully usable. */
        })
    }
    /* Mobile speed fix (owner order 2026-12-16): on coarse-pointer /
       small screens the 135KB motion chunk (GSAP + ScrollTrigger +
       Lenis + Anime.js) no longer loads right after first paint.
       Lenis smooth-wheel does nothing on touch and the mobile hero
       effect is only a scrub fade, yet parsing/executing the chunk
       inside the load window was the main-thread cost behind the
       homepage mobile PageSpeed 43. It now arms on the reader's
       first scroll/touch/key interaction; the impl's past-hero guard
       keeps a late setup from displacing anything, and titles stay
       visible static until then. Desktop behavior is unchanged. */
    const deferMotion =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768
    if (deferMotion) {
      motionEvents.forEach((ev) =>
        window.addEventListener(ev, startMotion, { passive: true, once: true })
      )
    } else {
      try {
        motionPo = new PerformanceObserver((list) => {
          if (list.getEntries().some((e) => e.name === 'first-contentful-paint')) startMotion()
        })
        motionPo.observe({ type: 'paint', buffered: true })
      } catch {
        motionPo = null
      }
      motionTimer = window.setTimeout(startMotion, 1600)
    }

    /* Pause infinite CSS animations while their section is offscreen
       (lion breathing, hero scanline, dot-stream pulse/comets):
       they cost main-thread/compositor work even when nobody can
       see them. Visible state is pixel-identical. */
    let animPauseCleanup: (() => void) | null = null
    {
      const animated = Array.from(
        document.querySelectorAll('.hero, .dot-stream')
      ) as HTMLElement[]
      if (animated.length > 0) {
        const io = new IntersectionObserver(
          (entries) => {
            for (const e of entries) {
              ;(e.target as HTMLElement).classList.toggle('anim-paused', !e.isIntersecting)
            }
          },
          { rootMargin: '80px 0px' }
        )
        animated.forEach((el) => io.observe(el))
        animPauseCleanup = () => io.disconnect()
      }
    }

    return () => {
      cancelled = true
      if (sweepTimer !== undefined) window.clearTimeout(sweepTimer)
      if (motionTimer !== undefined) window.clearTimeout(motionTimer)
      if (motionPo) motionPo.disconnect()
      motionEvents.forEach((ev) => window.removeEventListener(ev, startMotion))
      animPauseCleanup?.()
      motionCleanup?.()
      progressCleanup?.()
      revealCleanup?.()
      tiltCleanup?.()
    }
    // Re-run per page: new sections need their own triggers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dep])
}
