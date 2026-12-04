/* Generic page: h1 + breadcrumb (raw blocks) + the extracted sections. */
import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import type { PageData, Lang } from '../lib/site'
import Blocks from '../components/Blocks'
import { HeroLion } from '../components/HeroLion'

export default function Page({ page, lang }: { page: PageData; lang: Lang }) {
  return (
    <main>
      <Blocks blocks={page.blocks} lang={lang} />
    </main>
  )
}

/* 404: v34 (owner order 2026-12-04) — an editorial composition, not
   the old centred card: ghost 404 + folio rule + Lalezar verdict +
   ruled exit index from the data blocks, with the halftone lion as
   the graphic counterweight in the grid's second column. The generic
   <main> has no class, so the 404 content ran flush to the right
   edge (QA FAIL) before p404-main existed.
   v33: the data carries BOTH language blocks (p404-fa + p404-en), so
   both h1s rendered (double h1, R-39). Only the block matching the
   current route's language renders now — /en/* shows EN, everything
   else FA. The static 404.html is prerendered from '/__not-found__'
   (not /en), so it carries the FA block.
   The exit index's search row is a raw-HTML button ([data-open-search]
   in 404.json); this delegated handler summons the header search —
   the header's own .search-toggle click, with the Ctrl+K keydown the
   header listens for as the fallback. */
export function NotFound({ page }: { page: PageData }) {
  const loc = useLocation()
  const lang: Lang = loc.pathname.startsWith('/en') ? 'en' : 'fa'
  const blocks = page.blocks.filter((b) => {
    const cls = (b.class as string) ?? ''
    if (!cls.includes('p404-lang')) return true
    return cls.includes(lang === 'fa' ? 'p404-fa' : 'p404-en')
  })
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!(e.target as HTMLElement).closest('[data-open-search]')) return
      const btn = document.querySelector<HTMLButtonElement>('.search-toggle')
      if (btn) {
        btn.click()
        return
      }
      document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }),
      )
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])
  return (
    <main className="p404-main">
      <span className="p404-ghost" aria-hidden="true">
        404
      </span>
      <div className="p404-grid">
        <div className="p404-copy">
          <Blocks blocks={blocks} lang={lang} />
        </div>
        <span className="lion-stack p404-lion" aria-hidden="true">
          <HeroLion density="d3" breathing={false} />
        </span>
      </div>
    </main>
  )
}
