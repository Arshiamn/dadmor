/* Hero — word-level typing tagline, breathing lion, living dot field.
   Typing is WORD-level for Persian (never split a Persian word into
   characters — joining breaks). The h1 words reveal one by one with a
   caret; the glitch scheduler (lib/glitch) takes over after.

   Hero 01 + 03 + 06 (2026-12-08, owner choice): the three.js HeroCanvas
   is GONE — its ~925 KB chunk, its WebGL terrain/rain/aurora and its
   LCP-gated mount are replaced by three light layers that combine:
     01 dot-field — the lion assembles from a drifting dot cloud
        (per-circle CSS assemble on the lion's own 194 halftone dots,
        eyes ignite last) over a 2D-canvas ambient dot field
        (HeroDotField, ~2 KB, every device including phones);
     03 aurora — violet/green aurora ribbons + light streaks flowing
        BEHIND the logo, pure CSS gradients, compositor-animated;
     06 parallax — three depth layers (aurora watermark / dot mane /
        copy) sliding at different rates on pointer + scroll.
   The lion and its breathing are EXACTLY as before (HeroLion.tsx,
   v5.css lion-breathe / lion-eyes-glow, --duration-breath 3000ms —
   do NOT touch). The holographic foil stays. No element in the hero
   carries a `view-transition-name`, and the dot-field canvas re-reads
   its theme colours on every data-theme change, so the hero survives
   the ink-bleed theme transition (View Transition, 1400ms) intact. */
import { Fragment, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { PageData, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import { HeroLion } from './HeroLion'
import HeroDotField from './HeroDotField'

/* Deterministic PRNG (mulberry32) so the assemble scatter is stable
   across re-mounts instead of reshuffling on every render. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export default function Hero({ page, lang, dark }: { page: PageData; lang: Lang; dark: boolean }) {
  const hero = page.hero!
  const words = hero.h1_text.split(/\s+/).filter(Boolean)
  // The accent phrase is the verb: FA «می ماند» is TWO space-separated
  // words since the ZWNJ was removed (owner order 2026-11-06 00:49),
  // so both get the accent; EN "lasts." is one word. Owner order
  // 2026-11-06 01:11: the WHOLE «می ماند» must be violet, not just «ماند».
  const accentWords = lang === 'fa' ? 2 : 1
  // The h1 typing entrance is CSS-only (v27, owner order 2026-11-06).
  // It used to be React state: the server rendered all words visible
  // while the client started at shown=0, so hydration ERASED the
  // prerendered title and typed it back in — on every refresh the full
  // title flashed, vanished, and re-appeared word by word (the hero
  // flicker). The words are now always rendered visible in the HTML
  // (good for SEO / no-JS) and the staggered fade-in is a CSS animation
  // (.hero h1 .w, hero-word-in, `backwards` fill so each word starts
  // hidden during its delay). No React state, no hydration mismatch,
  // no flash. The stagger is compressed (100ms steps, owner bug list
  // 2026-11-28) so the full headline reads complete within ~0.8s.
  // Reduced-motion shows the title at once (the animation is disabled
  // in the reduced-motion block in v5.css).
  const sectionRef = useRef<HTMLElement | null>(null)
  /* Assemble re-entry state: effect callbacks mutate the ref's
     properties (the sanctioned shape — never a reassigned `let`). */
  const assembleStateRef = useRef({ wasOut: false, outSince: 0 })
  const parallaxRafRef = useRef(0)

  // Concept 01 — the lion assembles from a drifting dot cloud.
  // On mount each of the lion's 194 halftone circles gets a random
  // scatter offset (--dx/--dy) and stagger (--dd); adding
  // .hero-assemble starts the per-circle fly-in (v5.css: lion-dot-in)
  // while the face slides in and the eyes pop in LAST
  // (lion-eyes-in, 650ms delay — the eyes ignite last, as in the
  // concept). The class is NEVER removed: the face/eyes assemble
  // animations share the `animation` property with the breathing
  // pulse, so removing it would restart breathing from its 0.35
  // trough (a visible dim). The dots re-scatter on re-entry after
  // scrolling away, through a separate .hero-scatter class with its
  // own keyframes (lion-dot-scatter) — toggling it restarts only the
  // circles, never the breathing. Reduced-motion: no assemble at all,
  // the lion simply renders at home.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const heroEl = sectionRef.current
    if (!heroEl) return
    const lionSvg = heroEl.querySelector('.hero-lion-svg') as HTMLElement | null
    if (!lionSvg) return
    const circles = Array.from(
      lionSvg.querySelectorAll('.lion-dots circle'),
    ) as SVGCircleElement[]
    if (circles.length === 0) return
    const rand = mulberry32(20261208)
    const scatter = () => {
      for (const c of circles) {
        c.style.setProperty('--dx', `${((rand() - 0.5) * 180).toFixed(1)}px`)
        c.style.setProperty('--dy', `${((rand() - 0.5) * 140).toFixed(1)}px`)
        c.style.setProperty('--dd', `${(rand() * 520).toFixed(0)}ms`)
      }
    }
    scatter()
    lionSvg.classList.add('hero-assemble')
    const st = assembleStateRef.current
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        st.wasOut = true
        st.outSince = Date.now()
      } else if (st.wasOut && Date.now() - st.outSince > 1000) {
        st.wasOut = false
        scatter()
        lionSvg.classList.remove('hero-scatter')
        void lionSvg.getBoundingClientRect() // reflow: restart the animation
        lionSvg.classList.add('hero-scatter')
      }
    })
    io.observe(heroEl)
    return () => io.disconnect()
  }, [])

  // Concept 06 — parallax depth layers, pointer + scroll.
  // One rAF-lerped pointer target (--px/--py, -0.5..0.5) and a scroll
  // progress (--sy, 0 at the top, 1 when the hero has scrolled out);
  // v5.css gives each layer its own multiplier (far aurora ×small,
  // mid dot-field + lion ×medium, near copy ×large), transform-only
  // so it stays composited. The pointer loop runs only while the
  // pointer is settling (it stops itself at rest); --sy is written
  // from a passive scroll listener, so there is no permanent rAF
  // while the hero sits still. Fine pointer only for the pointer
  // half; scroll parallax runs on touch too. Reduced-motion: off.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const heroEl = sectionRef.current
    if (!heroEl) return
    const fine = window.matchMedia('(pointer: fine)').matches
    const target = { x: 0, y: 0 }
    const current = { x: 0, y: 0 }
    const rafBox = parallaxRafRef
    const writeSy = () => {
      const r = heroEl.getBoundingClientRect()
      const sy = Math.max(0, Math.min(1, (64 - r.top) / Math.max(1, r.height)))
      heroEl.style.setProperty('--sy', sy.toFixed(3))
    }
    const loop = () => {
      current.x += (target.x - current.x) * 0.08
      current.y += (target.y - current.y) * 0.08
      heroEl.style.setProperty('--px', current.x.toFixed(3))
      heroEl.style.setProperty('--py', current.y.toFixed(3))
      if (Math.abs(target.x - current.x) > 0.001 || Math.abs(target.y - current.y) > 0.001) {
        rafBox.current = requestAnimationFrame(loop)
      } else {
        rafBox.current = 0
      }
    }
    const kick = () => {
      if (!rafBox.current) rafBox.current = requestAnimationFrame(loop)
    }
    const onMove = (e: PointerEvent) => {
      const r = heroEl.getBoundingClientRect()
      target.x = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5))
      target.y = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5))
      kick()
    }
    const onLeave = () => {
      target.x = 0
      target.y = 0
      kick()
    }
    writeSy()
    window.addEventListener('scroll', writeSy, { passive: true })
    if (fine) {
      heroEl.addEventListener('pointermove', onMove)
      heroEl.addEventListener('pointerleave', onLeave)
    }
    return () => {
      if (rafBox.current) cancelAnimationFrame(rafBox.current)
      window.removeEventListener('scroll', writeSy)
      if (fine) {
        heroEl.removeEventListener('pointermove', onMove)
        heroEl.removeEventListener('pointerleave', onLeave)
      }
    }
  }, [])

  // Holographic foil + 3D tilt on the lion (owner order 2026-11-06): the
  // lion turns with the pointer, and the foil gradient (--fx/--fy)
  // travels with the turn, so the material reads as holographic foil.
  // v12 (owner order 2026-11-06 01:04: stronger + faster mouse response):
  // tilt ±6deg -> ±10deg. v13: px/py are computed relative to the LION
  // itself, not the whole hero — over the lion (near the hero's centre)
  // the hero-relative px was small, so the tilt only ever reached ~2-3deg
  // (v12 QA). Now hovering the lion spans the full ±10deg. Fine pointer
  // only; the tilt is on .lion-stack so it never fights the GSAP scale
  // on .hero-lion. No CSS transition on the transform — the tilt follows
  // the pointer immediately.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches === false) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const stack = document.querySelector('.lion-stack') as HTMLElement | null
    const heroEl = document.querySelector('.hero') as HTMLElement | null
    if (!stack || !heroEl) return
    const onMove = (e: PointerEvent) => {
      const r = stack.getBoundingClientRect()
      const px = Math.max(-0.5, Math.min(0.5, (e.clientX - r.left) / r.width - 0.5))
      const py = Math.max(-0.5, Math.min(0.5, (e.clientY - r.top) / r.height - 0.5))
      stack.style.transform = `perspective(700px) rotateX(${(-py * 10).toFixed(2)}deg) rotateY(${(px * 10).toFixed(2)}deg)`
      stack.style.setProperty('--fx', `${((px + 0.5) * 100).toFixed(1)}%`)
      stack.style.setProperty('--fy', `${((py + 0.5) * 100).toFixed(1)}%`)
    }
    const onLeave = () => {
      stack.style.transform = ''
    }
    heroEl.addEventListener('pointermove', onMove)
    heroEl.addEventListener('pointerleave', onLeave)
    return () => {
      heroEl.removeEventListener('pointermove', onMove)
      heroEl.removeEventListener('pointerleave', onLeave)
    }
  }, [])

  const sub = hero.paragraphs[1] ?? ''
  const statsHtml = hero.paragraphs[2] ?? ''
  const brandHtml = hero.paragraphs[3] ?? ''

  return (
    <section className="hero container" ref={sectionRef}>
      {/* 03 aurora (far layer): violet/green ribbons + light streaks
          flowing behind the logo — CSS gradients only, no JS, no
          canvas. Paints on the very first frame, so the hero is never
          empty while the dot field mounts. */}
      <div className="hero-backdrop" aria-hidden="true">
        <span className="aurora-glow" />
        <span className="aurora-ribbon r1" />
        <span className="aurora-ribbon r2" />
        <span className="aurora-ribbon r3" />
        <span className="aurora-streak s1" />
        <span className="aurora-streak s2" />
      </div>
      {/* 01 dot field (mid layer): the drifting cloud the lion
          assembles out of. 2D canvas, theme-aware, every device. */}
      <HeroDotField dark={dark} />
      {/* 06 far layer: the giant outlined dadmor watermark, sliding
          slowest of all. Hidden on mobile — the small hero stays clean. */}
      <div className="hero-watermark" aria-hidden="true">
        dadmor
      </div>
      <div className="hero-boot-sweep" aria-hidden="true" />
      <div className="hero-text">
        {hero.eyebrow ? <p className="hero-eyebrow glitchable">{slogan(hero.eyebrow)}</p> : null}
        {/* The space between words is a direct child text node of the h1
            (between the .w spans), NOT inside a wrapper span: a trailing
            space inside an inline-block wrapper is trimmed by CSS, so the
            DOM/accessible text read "Astructurethatlasts." (QA FAIL). */}
        <h1 className="glitchable" aria-label={hero.h1_text}>
          {words.map((w, i) => (
            <Fragment key={i}>
              {/* The accent phrase is the verb: «می ماند» / "lasts." is
                  violet; the middle word («که» / "that") is NOT — the v4
                  nth-child(odd/even) alternation coloured every even word
                  (so «که» was purple). Owner order 2026-11-06. FA «می ماند»
                  is two words (see accentWords above), so both are violet. */}
              <span className={`w${i >= words.length - accentWords ? ' w-accent' : ''}`}>
                {w}
              </span>
              {i < words.length - 1 ? ' ' : ''}
            </Fragment>
          ))}
        </h1>
        {sub && <p dangerouslySetInnerHTML={{ __html: sub }} />}
        <div className="hero-ctas">
          {hero.ctas.map((c) => (
            <Link key={c.href} className={c.class} to={c.href}>
              {slogan(c.text)}
            </Link>
          ))}
        </div>
        {statsHtml && <div className="hero-stats" dangerouslySetInnerHTML={{ __html: statsHtml }} />}
        {brandHtml && <p className="hero-brandline" dangerouslySetInnerHTML={{ __html: brandHtml }} />}
      </div>
      <div className="hero-lion">
        <div className="lion-stack">
          <HeroLion density="d3" breathing label={lang === 'fa' ? 'شیر دادمور، ساخته از نقطه ها' : 'The dadmor lion, made of dots'} />
          {/* Holographic foil layer: an iridescent gradient whose position
              follows the lion's tilt (--fx/--fy), so the dots read as foil
              when the lion turns. */}
          <span className="foil" aria-hidden="true" />
        </div>
      </div>
    </section>
  )
}
