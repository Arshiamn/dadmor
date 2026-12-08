/* Hero — word-level typing tagline, breathing lion, living dot field.
   Typing is WORD-level for Persian (never split a Persian word into
   characters — joining breaks). The h1 words reveal one by one with a
   caret; the glitch scheduler (lib/glitch) takes over after.

   Hero 01 + 03 + 07 (2026-12-08, owner choice — the 01+03+06 build
   was REJECTED the same day: assemble invisible, aurora garbage, no
   parallax; and the owner corrected 06 out, 07 in):
     01 dot-field — the lion assembles from a drifting dot cloud,
        SLOW and VISIBLE (~2.6s: per-circle stagger to 1800ms, eyes
        ignite last at ~2.2s) over a 2D-canvas ambient dot field
        (HeroDotField, ~2 KB, every device including phones);
     03 aurora — violet/green aurora ribbons + light streaks flowing
        BEHIND the logo as a real WebGL2 GLSL shader (HeroAurora,
        shader-lab proven: 7 fBm ribbon bands with bright cores,
        3 razor streaks, 2 bokeh layers, pointer parallax by depth);
     07 liquid glass — a WebGL2 shader lens floating over the
        lion's face (HeroLens, shader-lab proven: real refraction
        of the lion artwork, violet/cyan/magenta fringes, wavy
        liquid bottom edge, bright rim, pointer-driven drift).
   Cyberpunk HUD: typographic/data overlays ONLY — a status line, a
   live pointer-coordinate readout, a hex stream and a scanline.
   NO boxes, NO borders, NO panels around text or the lion (the
   owner explicitly hates framing/boxing in the hero, especially on
   mobile). The lens is over the LION, never behind text.
   The lion and its breathing are EXACTLY as before (HeroLion.tsx,
   v5.css lion-breathe / lion-eyes-glow, --duration-breath 3000ms —
   do NOT touch). The holographic foil stays. No element in the hero
   carries a `view-transition-name`, and the aurora + dot-field
   canvases re-read their theme colours on every data-theme change,
   so the hero survives the ink-bleed theme transition (View
   Transition, 1400ms) intact.

   Lens integration notes (shader-lab INTEGRATION.md §3–§4, adapted
   to the real hero):
   - The lens refracts the lion artwork ONLY, as a still — it cannot
     sample the live animated lion. The still is a hidden <img> of
     the lion SVG with its theme colours resolved (the live SVG uses
     var(--lion-ink) / var(--lion-eyes), which are undefined in an
     isolated image context and would render black) and the eye glow
     baked in as an SVG filter (the live glow is a CSS drop-shadow
     and would not appear inside the glass otherwise). The still is
     rebuilt whenever the theme flips, and the lens is keyed by its
     URL so it remounts and re-captures the new still.
   - The lens does NOT show the aurora inside the glass (it captures
     the lion + solid hero background only) — that matches the 07
     sample, where the glass holds the lion on a dark field.
   - The lens stays hidden until the assemble finishes (2.6s): a
     still of the complete lion must never be visible while the real
     lion is still forming from dots. Same on re-entry scatter.
   - The lens breathes with the lion: its root carries the same
     lion-breathe 3s opacity pulse in dark mode (v5.css), so the
     glass dims and brightens in sync instead of glowing flat
     through the breathing trough. Light mode: the lion does not
     breathe, neither does the lens.
   - Pointer: one shared pointerRef (normalised -1..1, hero-relative)
     feeds both shaders; the lens element itself rides the lion
     tilt, so the glass and the artwork never drift apart and the
     refraction mapping stays exact. */
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { PageData, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import { HeroLion } from './HeroLion'
import HeroDotField from './HeroDotField'
import HeroAurora from './HeroAurora'
import HeroLens from './HeroLens'
import heroD3Raw from '/img/hero-lion-d3.svg?raw'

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

/* Build the lion still the glass lens refracts: the live lion SVG
   with its theme colours resolved to literals (var(--lion-ink) /
   var(--lion-eyes) are undefined in an isolated image context) and
   the eye glow baked in as an SVG filter (the live glow is a CSS
   drop-shadow on .hero-lion-svg, which the capture cannot see).
   Client-only: reads getComputedStyle, so it runs in an effect,
   never during SSR/prerender. Returns a blob URL (never revoked
   during the session — at most two exist, one per theme, ~48 KB
   each — so a theme flip mid-capture can never 404 the load). */
function buildLionStill(dark: boolean): string {
  const cs = getComputedStyle(document.documentElement)
  const ink = cs.getPropertyValue('--lion-ink').trim() || (dark ? '#8c80ff' : '#5f54e6')
  const eyes = cs.getPropertyValue('--lion-eyes').trim() || (dark ? '#00ff41' : '#008f4c')
  let svg = heroD3Raw.replaceAll('var(--lion-ink)', ink).replaceAll('var(--lion-eyes)', eyes)
  svg = svg.replace('class="lion-eyes"', 'class="lion-eyes" filter="url(#eyeGlow)"')
  svg = svg.replace(
    /(<svg[^>]*>)/,
    '$1<defs><filter id="eyeGlow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="7" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>',
  )
  svg = svg.replace(/ id="(?:eyes|face|lion-root|wordmark)"/g, '')
  return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }))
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
  /* Live pointer-coordinate readout for the HUD (written straight
     into the span's textContent, never React state). */
  const coordsRef = useRef<HTMLSpanElement | null>(null)
  /* Shared pointer for both shaders (HeroAurora + HeroLens): one
     normalised -1..1 ref, hero-relative (x: left -1 → right +1;
     y: bottom -1 → top +1, the lab components' convention). The
     shaders lerp it internally, so raw writes are fine. */
  const pointerRef = useRef<{ x: number; y: number } | null>({ x: 0, y: 0 })
  /* Lens arming (show the glass only once the lion has formed):
     shared between the arming effect and the assemble effect. */
  const lensArmRef = useRef<{ arm: () => void; disarm: () => void } | null>(null)
  /* The lion still the lens refracts (client-only, rebuilt per theme). */
  const [lionStill, setLionStill] = useState<string | undefined>(undefined)
  /* The hidden <img> carrying the still — the lens captures this
     element (artworkRef). Its box is the lion stack's box. */
  const stillImgRef = useRef<HTMLImageElement | null>(null)

  useEffect(() => {
    setLionStill(buildLionStill(dark))
  }, [dark])

  // Shared pointer writer: one hero-relative pointermove feeds the
  // aurora parallax, the lens refraction/wave drift, the tilt and
  // the HUD readout (each through its own effect below). Any pointer
  // type: the lab shaders fall back to their own window listener
  // only when no pointerRef is passed, and here one always is.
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

  // Lens arming: the glass stays hidden (opacity 0 on the wrap)
  // until the assemble finishes — a still of the complete lion must
  // never show while the real lion is still forming from dots.
  // Reduced-motion has no assemble, so the lens arms at once.
  useEffect(() => {
    const heroEl = sectionRef.current
    if (!heroEl) return
    const arm = () => {
      heroEl.querySelector('.hero-lens-wrap')?.classList.add('is-armed')
    }
    const disarm = () => {
      heroEl.querySelector('.hero-lens-wrap')?.classList.remove('is-armed')
    }
    lensArmRef.current = { arm, disarm }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      arm()
      return
    }
    const t = window.setTimeout(arm, 2600)
    return () => window.clearTimeout(t)
  }, [])

  // Concept 01 — the lion assembles from a drifting dot cloud,
  // SLOW and VISIBLE (owner rejection 2026-12-08: the old 700ms
  // assemble "basically did not exist"). Each of the lion's 194
  // halftone circles gets a wide scatter offset (--dx/--dy) and a
  // stagger (--dd) up to 1800ms; with an 800ms flight the last dots
  // land at ~2.6s. The face slides in at ~500ms and the eyes ignite
  // LAST at ~2.2s (lion-eyes-in, v5.css). The class is NEVER
  // removed: the face/eyes assemble animations share the `animation`
  // property with the breathing pulse, so removing it would restart
  // breathing from its 0.35 trough (a visible dim). The dots
  // re-scatter on re-entry after scrolling away, through a separate
  // .hero-scatter class with its own keyframes (lion-dot-scatter) —
  // toggling it restarts only the circles, never the breathing.
  // The lens hides again on re-entry (the still must not show a
  // formed lion while the real one re-scatters) and re-arms after
  // the assemble. Reduced-motion: no assemble at all, the lion
  // simply renders at home.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const heroEl = sectionRef.current
    if (!heroEl) return
    const svg = heroEl.querySelector('.hero-lion-svg') as HTMLElement | null
    if (!svg) return
    const circles = Array.from(
      svg.querySelectorAll('.lion-dots circle'),
    ) as SVGCircleElement[]
    if (circles.length === 0) return
    const rand = mulberry32(20261208)
    const scatter = () => {
      for (const c of circles) {
        c.style.setProperty('--dx', `${((rand() - 0.5) * 520).toFixed(1)}px`)
        c.style.setProperty('--dy', `${((rand() - 0.5) * 400).toFixed(1)}px`)
        c.style.setProperty('--dd', `${(rand() * 1800).toFixed(0)}ms`)
      }
    }
    scatter()
    svg.classList.add('hero-assemble')
    const st = assembleStateRef.current
    const io = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        st.wasOut = true
        st.outSince = Date.now()
      } else if (st.wasOut && Date.now() - st.outSince > 1000) {
        st.wasOut = false
        scatter()
        lensArmRef.current?.disarm()
        window.setTimeout(() => lensArmRef.current?.arm(), 2600)
        svg.classList.remove('hero-scatter')
        void svg.getBoundingClientRect() // reflow: restart the animation
        svg.classList.add('hero-scatter')
      }
    })
    io.observe(heroEl)
    return () => io.disconnect()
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
  // the pointer immediately. The liquid-glass lens rides inside
  // .lion-stack, so it tilts along with the lion (and the refraction
  // mapping stays exact because glass and artwork move together).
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
      {/* 01 dot field (mid layer): the drifting cloud the lion
          assembles out of. 2D canvas, theme-aware, every device. */}
      <HeroDotField dark={dark} />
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
          {/* The lion still the glass refracts: a hidden <img> of the
              resolved-colour SVG (see buildLionStill). visibility:hidden
              keeps its box and keeps it loading — the lens draws from it.
              Never display:none (that would collapse its box to 0). */}
          {lionStill ? (
            <img
              ref={stillImgRef}
              src={lionStill}
              className="hero-lens-still"
              alt=""
              aria-hidden="true"
            />
          ) : null}
          {/* 07 liquid glass: the lens floating over the lion's face.
              The wrap positions it and owns the arming fade (hidden
              until the assemble finishes); the lab lens inside owns
              the glass. Keyed by the still URL so a theme flip
              remounts it onto the new still. */}
          <div className="hero-lens-wrap" aria-hidden="true">
            {lionStill ? (
              <HeroLens
                key={lionStill}
                artworkRef={stillImgRef}
                pointerRef={pointerRef}
                className="hero-lens"
              />
            ) : null}
            {/* Plain-text tag riding the lens — typographic HUD only,
                no box, no border. */}
            <span className="hero-lens-tag">LENS://LIQUID-GLASS_07</span>
          </div>
        </div>
      </div>
    </section>
  )
}
