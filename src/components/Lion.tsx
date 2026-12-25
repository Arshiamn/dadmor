/* The dadmor lion, inlined so CSS variables pierce it.
   The v5 lion SVGs (scripts/build-lions.py) carry:
     .lion-dots: the 194 halftone circles (breathing target)
     .lion-face: the 53-subpath face, fill var(--lion-ink)
     .lion-eyes: the 2-subpath eyes, fill var(--lion-eyes), id="eyes"
   Dark: violet ink + green eyes. Light: indigo ink + green eyes (the
   light shade of the signature green, owner 2026-11-28). The breathing
   pulse lives in v5.css and runs only in dark mode (class
   lion-breathing on the wrapper); in light mode only the eyes glow. */

import wordmarkSvgRaw from '/img/dadmor-halftone-wordmark.svg?raw'
/* v33: only d3 is ever rendered (Hero + 404 both pass density="d3").
   d0–d2 were imported via ?raw and sat in the main bundle unused
   (~145KB raw / ~46KB gzip). The SVG files stay in public/img/ for
   now; only the bundle imports are dropped.
   The d3 hero lion itself moved to HeroLion.tsx (2026-12-03): only
   the homepage and the 404 page render it, so its ~48 KB string no
   longer rides in this shared module. */

/* The generated SVGs carry id="eyes|face|lion-root|wordmark" hooks, and the
   same markup is inlined several times per page (header, footer, hero), so
   those ids would repeat in one document. Nothing references them (styling
   and animation are class-based: .lion-eyes, .lion-face, .lion-dots), so
   strip them at inline time and keep the document valid. */
const stripIds = (svg: string) =>
  svg
    .replace(/ id="(?:eyes|face|lion-root|wordmark)"/g, '')
    /* Inline SVG <title> counts as extra document titles in SEO
       crawlers (multiple title / title outside head on every page).
       The wrapper span already carries aria-hidden or aria-label. */
    .replace(/<title>[^<]*<\/title>/g, '')
const wordmarkSvg = stripIds(wordmarkSvgRaw)

export function LionIcon({
  breathing = false,
  className = '',
  label,
}: {
  breathing?: boolean
  className?: string
  label?: string
}) {
  /* SEO batch 2026-12-08: the header lion is a static mark, so it now
     references the external SVG sprite file instead of inlining the
     full 48 KB halftone markup into every page's HTML and the shared
     bundle. CSS custom properties (--lion-ink / --lion-eyes) inherit
     into the <use> shadow tree, so dark and light themes keep their
     exact colours; the breathing hero lion stays inline in
     HeroLion.tsx where its class-based animation needs the markup. */
  return (
    <span
      className={`lion-inline lion-icon${breathing ? ' lion-breathing' : ''} ${className}`}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      <svg viewBox="123 74 312 356" focusable="false" aria-hidden="true">
        <use href="/img/dadmor-halftone-icon.svg#lion-root" />
      </svg>
    </span>
  )
}

/* The wordmark alone (dadmor-halftone-wordmark.svg, 301x78), the brand
   lockup is ONE lion icon + this wordmark. The old LionWord inlined the
   FULL logo SVG (lion + wordmark) into the wordmark's wide box, so the
   header showed TWO lions and the wordmark rendered clipped ("dadn r").
   Never inline the full logo file as the wordmark. */
export function LionWordmark({ className = '' }: { className?: string }) {
  return (
    <span
      className={`lion-inline lion-word ${className}`}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: wordmarkSvg }}
    />
  )
}
