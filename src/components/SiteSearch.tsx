/* Site search (owner order 2026-12-04): the Liquid Glass GlassSearch
   field (components/liquid-glass, copied verbatim from the kit) over
   dadmor's own content — articles, services, pages & tools, in the
   visitor's language (lib/search-data). Summoned from the header's
   search button or Ctrl+K; this whole component is a lazy chunk, so
   nothing of it (the glass engine, the Tailwind utilities) loads
   until the first summon. Identity: the tinted material painted in
   dadmor's violet (the --color-primary token, via the .dadmor-search
   rules in styles/v5.css), dadmor's font, RTL-correct layout. */

import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { GlassSearch, type GlassSearchLayer } from './liquid-glass/glass-search'
import { searchLayers } from '../lib/search-data'
import type { Lang } from '../lib/site'
import '../styles/glass-tailwind.css'

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/* Layer icons in the header icons' hand-drawn stroke style. */
const LAYER_ICONS: Record<string, ReactNode> = {
  articles: (
    <svg {...ICON_PROPS} width="20" height="20" aria-hidden="true">
      <path d="M6 3.5h9L19 7.5v13H6z" />
      <path d="M14.5 3.5v4.5H19" />
      <path d="M9 12h6M9 15.5h6" />
    </svg>
  ),
  services: (
    <svg {...ICON_PROPS} width="20" height="20" aria-hidden="true">
      <rect x="4" y="4" width="7" height="7" rx="1.5" />
      <rect x="13" y="4" width="7" height="7" rx="1.5" />
      <rect x="4" y="13" width="7" height="7" rx="1.5" />
      <rect x="13" y="13" width="7" height="7" rx="1.5" />
    </svg>
  ),
  pages: (
    <svg {...ICON_PROPS} width="20" height="20" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" />
      <path d="m15.5 8.5-2 5-5 2 2-5z" />
      <path d="M12 12h.01" />
    </svg>
  ),
}

const COPY: Record<Lang, { label: string; placeholder: string; empty: string }> = {
  fa: { label: 'جستجو در سایت', placeholder: 'جستجو در دادمور…', empty: 'نتیجه‌ای پیدا نشد' },
  en: { label: 'Search the site', placeholder: 'Search dadmor…', empty: 'No results found' },
}

export default function SiteSearch({ lang, onClose }: { lang: Lang; onClose: () => void }) {
  const navigate = useNavigate()
  const panelRef = useRef<HTMLDivElement>(null)
  const copy = COPY[lang]

  const layers = useMemo<GlassSearchLayer[]>(
    () =>
      searchLayers(lang).map((l) => ({
        value: l.value,
        label: l.label,
        icon: LAYER_ICONS[l.value],
        items: l.items,
      })),
    [lang],
  )

  /* Escape closes the summoned search outright (the field's own
     Escape only clears the text, then the chosen layer — inside a
     dialog the visitor expects one press to leave). Capture phase so
     it wins over the field's handler. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [onClose])

  /* The page behind must not scroll while the search is up. */
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
    }
  }, [])

  /* Put the caret in the field as it arrives. */
  useEffect(() => {
    const id = window.setTimeout(() => {
      panelRef.current?.querySelector('input')?.focus()
    }, 60)
    return () => window.clearTimeout(id)
  }, [])

  return (
    <div
      className="search-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={copy.label}
      dir={lang === 'fa' ? 'rtl' : 'ltr'}
      data-lenis-prevent=""
    >
      <div className="search-backdrop" onClick={onClose} aria-hidden="true" />
      <div className="search-panel" ref={panelRef}>
        {/* The kit's geometry is LTR (droplets bud off the field's end,
            the completion flows after the caret): the field itself runs
            LTR so those mechanics land as designed, while the Persian
            text inside it still shapes and reads as Persian. */}
        <div dir="ltr">
          <GlassSearch
          arrive
          material="tinted"
          className="dadmor-search-field"
          label={copy.label}
          placeholder={copy.placeholder}
          empty={copy.empty}
          layers={layers}
            onAction={(item) => {
              onClose()
              navigate(item.value)
            }}
          />
        </div>
      </div>
    </div>
  )
}
