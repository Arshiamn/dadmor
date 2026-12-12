import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import type { Block, PageData, Lang } from '../lib/site'
import Blocks from '../components/Blocks'

export default function Page({ page, lang }: { page: PageData; lang: Lang }) {
  return (
    <main>
      <Blocks blocks={page.blocks} lang={lang} />
    </main>
  )
}

export function NotFound({ page }: { page: PageData }) {
  const loc = useLocation()
  const lang: Lang = loc.pathname.startsWith('/en') ? 'en' : 'fa'
  const languageClass = lang === 'fa' ? 'p404-fa' : 'p404-en'
  const languageGroup = page.blocks.find((block) =>
    String(block.class ?? '').split(' ').includes(languageClass),
  )
  const blocks = (languageGroup?.blocks as Block[] | undefined) ?? []
  const rawBlocks = blocks.filter((block) => block.t === 'raw')
  const titleBlock = rawBlocks.find((block) => String(block.html ?? '').includes('<h1'))
  const leadBlock = rawBlocks.find((block) => String(block.html ?? '').includes('<p'))
  const exitsBlock = rawBlocks.find((block) => String(block.html ?? '').includes('class="p404-exits"'))
  const extract = (html: string, tag: string) =>
    html.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`))?.[1] ?? ''
  const title = extract(String(titleBlock?.html ?? ''), 'h1')
  const lead = extract(String(leadBlock?.html ?? ''), 'p')
  const exits = String(exitsBlock?.html ?? '')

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
      <nav className="breadcrumb container" aria-label={lang === 'fa' ? 'مسیر صفحه' : 'Breadcrumb'}>
        <ol>
          <li><a href={lang === 'fa' ? '/' : '/en/'}>{lang === 'fa' ? 'خانه' : 'Home'}</a></li>
          <li aria-current="page">{lang === 'fa' ? 'صفحه پیدا نشد' : 'Page not found'}</li>
        </ol>
      </nav>
      <section className="page-head container p404-head">
        <h1 className="p404-title glitchable" dangerouslySetInnerHTML={{ __html: title }} />
        <p className="lead p404-lede" dangerouslySetInnerHTML={{ __html: lead }} />
      </section>
      <div className="container p404-exit-wrap" dangerouslySetInnerHTML={{ __html: exits }} />
    </main>
  )
}
