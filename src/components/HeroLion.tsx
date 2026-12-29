/* The hero lion (the large halftone d3), split out of Lion.tsx
   (performance order 2026-12-03): its SVG string is ~48 KB and only
   the homepage hero and the 404 page render it, so it lives in those
   routes' chunks now instead of riding in the shared bundle through
   the header/footer lion (Lion.tsx, which every page loads). The
   markup and classes are unchanged. See Lion.tsx for the design
   notes on the lion set. */
import heroD3Raw from '/img/hero-lion-d3.svg?raw'

/* The generated SVGs carry id="eyes|face|lion-root|wordmark" hooks, and
   the same markup is inlined several times per page (header, footer,
   hero), so those ids would repeat in one document. Nothing references
   them (styling and animation are class-based), so strip them at
   inline time and keep the document valid. */
const stripIds = (svg: string) =>
  svg
    .replace(/ id="(?:eyes|face|lion-root|wordmark)"/g, '')
    /* Inline SVG <title> counts as extra document titles in SEO
       crawlers (multiple title / title outside head on every page).
       The wrapper span already carries aria-hidden or aria-label. */
    .replace(/<title>[^<]*<\/title>/g, '')
    /* Halftone dot coordinates carry 2 decimals; 1 decimal is subpixel
       at hero size and trims ~7 KB from the homepage HTML. */
    .replace(/\d+\.\d+/g, (v) => parseFloat(v).toFixed(1).replace(/\.0$/, ''))

const HERO = { d3: stripIds(heroD3Raw) } as const

export function HeroLion({
  density = 'd3',
  breathing = true,
  className = '',
  label,
}: {
  density?: keyof typeof HERO
  breathing?: boolean
  className?: string
  label?: string
}) {
  return (
    <span
      className={`hero-lion-svg glitchable lion-glitch${breathing ? ' lion-breathing' : ''} ${className}`}
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
      dangerouslySetInnerHTML={{ __html: HERO[density] }}
    />
  )
}
