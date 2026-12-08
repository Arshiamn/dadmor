/* Hero — word-level typing tagline, breathing lion, aurora.
   Typing is WORD-level for Persian (never split a Persian word into
   characters — joining breaks). The h1 words reveal one by one with a
   caret; the glitch scheduler (lib/glitch) takes over after.

   Hero 03 only (2026-12-08, owner order - after viewing the preview
   on his iPhone he removed 01 and 07):
     03 aurora - violet/green aurora ribbons + light streaks flowing
        BEHIND the logo as a real WebGL2 GLSL shader (HeroAurora,
        shader-lab proven: 7 fBm ribbon bands with bright cores,
        3 razor streaks, 2 bokeh layers, pointer parallax by depth).
   Removed the same day:
     01 dot-field - the lion's assemble entrance (per-circle scatter,
        eyes igniting last at ~2.2s) and the ambient 2D dot-field
        canvas (HeroDotField). The lion is now the static halftone-dot
        logo, all dots at full opacity - no entrance, no scatter.
     07 liquid glass - the WebGL2 shader lens over the lion's face
        (HeroLens) and the hidden still image that fed it.
   Why the eyes are fixed by this removal (owner bug report: the
   logo's eyes rendered too small on his phone): the assemble owned
   the eyes' transform - `lion-eyes-in` scaled them from 0.3, with a
   2200ms delay and `both` fill, so they sat at 30% size for the
   first 2.2s of every hero mount AND shrank back to 30% for another
   2.2s on every theme flip (the animation list changes with the
   theme, restarting the one-shot); and the lens refracted the eyes
   ~17% smaller than the SVG on mobile (measured). With both gone
   nothing scales the eyes any more: they render at their natural
   SVG size (28.5 x 19.8 user units each) with the breathing glow
   only - exactly as in the v27 hero the owner was happy with.
   Cyberpunk HUD: typographic/data overlays ONLY - a status line, a
   live pointer-coordinate readout, a hex stream and a scanline.
   NO boxes, NO borders, NO panels around text or the lion (the
   owner explicitly hates framing/boxing in the hero, especially on
   mobile).
   The lion and its breathing are EXACTLY as before (HeroLion.tsx,
   v5.css lion-breathe / lion-eyes-glow, --duration-breath 3000ms -
   do NOT touch). The holographic foil stays. No element in the hero
   carries a `view-transition-name`, and the aurora canvas re-reads
   its theme colours on every data-theme change, so the hero survives
   the ink-bleed theme transition intact. */
import { Fragment, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import type { PageData, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import { HeroLion } from './HeroLion'
import HeroAurora from './HeroAurora'

/* `dark` is passed by the parent (Home) but not read here any more:
   the aurora shader reads the theme from CSS variables, so the hero
   no longer needs the prop - it stays in the type so the call site
   (`<Hero … dark={dark} />`) keeps compiling. */
export default function Hero({ page, lang }: { page: PageData; lang: Lang; dark: boolean }) {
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
  /* Live pointer-coordinate readout for the HUD (written straight
     into the span's textContent, never React state). */
  const coordsRef = useRef<HTMLSpanElement | null>(null)
  /* Shared pointer for the aurora shader: one normalised -1..1 ref,
     hero-relative (x: left -1 → right +1; y: bottom -1 → top +1, the
     lab component's convention). The shader lerps it internally, so
     raw writes are fine. */
  const pointerRef = useRef<{ x: number; y: number } | null>({ x: 0, y: 0 })

  // Shared pointer writer: one hero-relative pointermove feeds the
  // aurora parallax, the tilt and the HUD readout (each through its
  // own effect below). Any pointer type: the lab shader falls back
  // to its own window listener only when no pointerRef is passed,
  // and here one always is.
  useEffect(() => {
    const heroEl = sectionRef.current
    if (!heroEl) return
    const onMove = (e: PointerEvent) => {
      const r = heroEl.getBoundingClientRect()
      if (r.width === 0 || r.height === 0) return
      if (!pointerRef.current) pointerRef.current = { x: 0, y: 0 }
      pointerRef.current.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1))
      pointerRef.current.y = Math.max(-1, Math.min(1, 1 - ((e.clientY - r.top) / r.height) * 2))
    }
    const onLeave = () => {
      if (pointerRef.current) {
        pointerRef.current.x = 0
        pointerRef.current.y = 0
      }
    }
    heroEl.addEventListener('pointermove', onMove)
    heroEl.addEventListener('pointerleave', onLeave)
    return () => {
      heroEl.removeEventListener('pointermove', onMove)
      heroEl.removeEventListener('pointerleave', onLeave)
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

  // HUD pointer-coordinate readout: a rAF-throttled direct DOM write
  // (no React state, no re-render per mouse move). Fine pointer only.
  useEffect(() => {
    if (window.matchMedia('(pointer: fine)').matches === false) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const heroEl = sectionRef.current
    const span = coordsRef.current
    if (!heroEl || !span) return
    const rafBox = { current: 0 }
    const onMove = (e: PointerEvent) => {
      if (rafBox.current) return
      rafBox.current = requestAnimationFrame(() => {
        rafBox.current = 0
        const r = heroEl.getBoundingClientRect()
        const x = Math.round(e.clientX - r.left)
        const y = Math.round(e.clientY - r.top)
        span.textContent = `X ${String(x).padStart(4, '0')} · Y ${String(y).padStart(4, '0')}`
      })
    }
    heroEl.addEventListener('pointermove', onMove)
    return () => {
      if (rafBox.current) cancelAnimationFrame(rafBox.current)
      heroEl.removeEventListener('pointermove', onMove)
    }
  }, [])

  const sub = hero.paragraphs[1] ?? ''
  const statsHtml = hero.paragraphs[2] ?? ''
  const brandHtml = hero.paragraphs[3] ?? ''

  return (
    <section className="hero container" ref={sectionRef} data-hero>
      {/* 03 aurora (far layer): the WebGL2 shader canvas (HeroAurora,
          shader-lab) plus a static CSS fallback glow that paints on
          the very first frame, so the hero is never empty while the
          shader mounts — and is the whole aurora when WebGL2 is
          unavailable (the lab component renders nothing then). */}
      <div className="hero-backdrop" aria-hidden="true">
        <span className="aurora-glow" />
        <HeroAurora className="hero-aurora" pointerRef={pointerRef} />
      </div>
      {/* Cyberpunk HUD — typographic/data overlays ONLY. No boxes,
          no borders, no panels around text or the lion. */}
      <div className="hero-hud" aria-hidden="true">
        <span className="hero-hud-status">
          SYS://NEON_FIELD — ONLINE<span className="hero-hud-cursor">▊</span>
        </span>
        <span className="hero-hud-coords">
          <span ref={coordsRef}>X 0000 · Y 0000</span>
        </span>
        <span className="hero-hud-hex">
          8C80FF · 00FF41 · B7A6FF · 0B0A14 · 00E676 · 5F54E6
        </span>
      </div>
      <div className="hero-scanline" aria-hidden="true" />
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
