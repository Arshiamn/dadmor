/* Hero, word-level typing tagline, breathing lion, muted field + calm wave.
   Typing is WORD-level for Persian (never split a Persian word into
   characters, joining breaks). The h1 words reveal one by one with a
   caret; the glitch scheduler (lib/glitch) takes over after.

   Hero Direction 1 (2026-12-09, owner choice: «میدان مات و موج آرام»):
   the WebGL2 aurora is gone (HeroAurora deleted). Behind the lion only
   a confined radial violet halo (8% dark / 6% light) and one thin SVG
   wave, drawn once in 900ms then static - both confined to the lion
   area, never under the headline or buttons. No fullscreen wash
   behind the hero any more, no WebGL, no blur, no particles, no
   mouse tracking. The foil is gone too (desktop + mobile): it washed
   the lion out on desktop.
   Removed earlier (2026-12-08, owner order):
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
   The hero used to carry a cyberpunk HUD (a status line, a live
   pointer-coordinate readout, a hex stream and a scanline). The
   status line went first, then the owner ordered the coords + hex
   stream removed too (2026-12-09): only the scanline remains.
   NO boxes, NO borders, NO panels around text or the lion (the
   owner explicitly hates framing/boxing in the hero, especially on
   mobile).
   The lion and its breathing are EXACTLY as before (HeroLion.tsx,
   v5.css lion-breathe / lion-eyes-glow, --duration-breath 3000ms -
   do NOT touch). No element in the hero carries a `view-transition-name`,
   and the theme change is now a circular View Transition reveal from
   the toggle button (App.tsx), so the hero flips with the rest of
   the page. */
import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import type { PageData, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import { HeroLion } from './HeroLion'

/* `dark` is passed by the parent (Home) but not read here any more:
   the hero has no shader or theme-dependent JS, the halo and wave
   read their colours from CSS variables - it stays in the type so
   the call site (`<Hero … dark={dark} />`) keeps compiling. */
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
  // prerendered title and typed it back in, on every refresh the full
  // title flashed, vanished, and re-appeared word by word (the hero
  // flicker). The words are now always rendered visible in the HTML
  // (good for SEO / no-JS) and the staggered fade-in is a CSS animation
  // (.hero h1 .w, hero-word-in, `backwards` fill so each word starts
  // hidden during its delay). No React state, no hydration mismatch,
  // no flash. The stagger is compressed (100ms steps, owner bug list
  // 2026-11-28) so the full headline reads complete within ~0.8s.
  // Reduced-motion shows the title at once (the animation is disabled
  // in the reduced-motion block in v5.css).
  const sub = hero.paragraphs[1] ?? ''
  const statsHtml = hero.paragraphs[2] ?? ''
  const brandHtml = hero.paragraphs[3] ?? ''

  return (
    <section className="hero container" data-hero>
      <div className="hero-scanline" aria-hidden="true" />
      <div className="hero-boot-sweep" aria-hidden="true" />
      <div className="hero-text">
        {hero.eyebrow ? <p className="hero-eyebrow glitchable">{slogan(hero.eyebrow)}</p> : null}
        {/* The space between words is a direct child text node of the h1
            (between the .w spans), NOT inside a wrapper span: a trailing
            space inside an inline-block wrapper is trimmed by CSS, so the
            DOM/accessible text read "Astructurethatlasts." (QA FAIL). */}
        <h1
          className="glitchable"
          aria-label={`${lang === 'fa' ? 'طراحی سایت فروشگاهی و شرکتی دادمور: ' : 'Ecommerce and corporate website design by dadmor: '}${hero.h1_text}`}
        >
          <span className="visually-hidden">
            {lang === 'fa'
              ? 'طراحی سایت فروشگاهی و شرکتی دادمور: '
              : 'Ecommerce and corporate website design by dadmor: '}
          </span>
          {words.map((w, i) => (
            <Fragment key={i}>
              {/* The accent phrase is the verb: «می ماند» / "lasts." is
                  violet; the middle word («که» / "that") is NOT, the v4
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
        {/* Direction 1 (2026-12-09): confined radial halo, limited to
            the lion area (behind the lion-stack, z-index 0), never under
            the headline or buttons. The thin SVG wave was removed
            2026-12-10: on a phone it crossed the lion's face at muzzle
            height and read as a mustache. */}
        <span className="hero-halo" aria-hidden="true" />
        <div className="lion-stack">
          <HeroLion density="d3" breathing label={lang === 'fa' ? 'شیر دادمور، ساخته از نقطه ها' : 'The dadmor lion, made of dots'} />
        </div>
      </div>
    </section>
  )
}
