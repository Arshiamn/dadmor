/* Articles index (2026-11-25 rebuild): the mockup skeleton Roxana
   approved, in dadmor's own design system. Hero masthead with the
   page's real copy plus a working search, category filter pills, and
   a clean card grid. Content is verbatim from ARTICLES_INDEX; the
   static art-path CTA band below stays in the page data. Filtering is
   client-side only: the prerender ships all six cards, so the page
   is complete with JS disabled. */
import { useMemo, useState } from 'react'
import type { Lang } from '../lib/site'
import { ARTICLES_INDEX, type ArticleCard } from '../data/articlesIndex'
import cmsIndexJson from '../data/articles-cms-index.json'

type CmsArticleIndex = {
  states: Record<string, string>
  articles: Record<Lang, ArticleCard[]>
}
const CMS_INDEX = cmsIndexJson as CmsArticleIndex

function indexForLanguage(lang: Lang) {
  const base = ARTICLES_INDEX[lang]
  const managedSlugs = new Set(Object.keys(CMS_INDEX.states || {}))
  const existing = base.articles.filter((article) => {
    const slug = article.href.match(/\/articles\/([^/]+)\/$/)?.[1]
    return !slug || !managedSlugs.has(slug)
  })
  const cms = CMS_INDEX.articles?.[lang] ?? []
  return { ...base, articles: [...cms, ...existing] }
}

const UI: Record<
  Lang,
  { searchLabel: string; placeholder: string; all: string; empty: string; reset: string; more: string; less: string }
> = {
  fa: {
    searchLabel: 'جستجوی مقالات',
    placeholder: 'جستجو در مقالات…',
    all: 'همه',
    empty: 'مقاله ای با این جستجو پیدا نشد.',
    reset: 'نمایش همه مقاله ها',
    more: 'بیشتر',
    less: 'کمتر',
  },
  en: {
    searchLabel: 'Search articles',
    placeholder: 'Search articles…',
    all: 'All',
    empty: 'No article matches this search.',
    reset: 'Show all articles',
    more: 'More',
    less: 'Less',
  },
}

/* Persian readers type Arabic ي/ك on some keyboards; fold both to the
   Persian letters so search matches the published text either way. */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim()
}

export default function ArticlesIndex({ lang }: { lang: Lang }) {
  const data = useMemo(() => indexForLanguage(lang), [lang])
  const ui = UI[lang]
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const categories = useMemo(
    () => [...new Set(data.articles.map((a) => a.category))],
    [data],
  )

  const visible = useMemo(() => {
    const q = norm(query)
    return data.articles.filter((a) => {
      if (category && a.category !== category) return false
      if (!q) return true
      return norm(`${a.title} ${a.excerpt} ${a.category}`).includes(q)
    })
  }, [data, query, category])

  const COLLAPSED_COUNT = 7
  const shownCategories = filtersOpen
    ? categories
    : categories.filter(
        (c, i) => i < COLLAPSED_COUNT || c === category,
      )

  const reset = () => {
    setQuery('')
    setCategory(null)
  }

  return (
    <>
      <section className="art-mast container">
        <p className="art-kicker">{data.kicker}</p>
        <h1 className="glitchable">{data.h1}</h1>
        <p className="art-manifesto" dangerouslySetInnerHTML={{ __html: data.manifesto }} />
        <div className="art-stats">
          {data.stats.map((s) => (
            <div className="stat" key={s.label}>
              <strong>{s.value}</strong>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
        <div className="art-search">
          <div className="art-search-box">
            <svg
              className="art-search-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" />
              <path d="m20.5 20.5-4.6-4.6" />
            </svg>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={ui.placeholder}
              aria-label={ui.searchLabel}
            />
          </div>
        </div>
      </section>
      <section className="container art-contents">
        <div className="art-filter-row" role="group" aria-label={ui.searchLabel}>
          <button
            type="button"
            className="art-pill"
            aria-pressed={category === null}
            onClick={() => setCategory(null)}
          >
            {ui.all}
          </button>
          {shownCategories.map((c) => (
            <button
              key={c}
              type="button"
              className="art-pill"
              aria-pressed={category === c}
              onClick={() => setCategory(category === c ? null : c)}
            >
              {c}
            </button>
          ))}
          {categories.length > COLLAPSED_COUNT && (
            <button
              type="button"
              className="art-pill art-pill-toggle"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              {filtersOpen ? ui.less : ui.more}
              <svg
                className="art-pill-chevron"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}
        </div>
        {visible.length > 0 ? (
          <div className="art-grid art-grid-index">
            {visible.map((a) => {
              const TitleTag = data.articles.indexOf(a) === 0 ? 'h2' : 'h3'
              return (
                <a className="art-card" href={a.href} key={a.href}>
                  <span className="art-card-media">
                    <img
                      src={a.cover}
                      alt={a.alt}
                      width={900}
                      height={600}
                      loading={data.articles.indexOf(a) === 0 ? undefined : 'lazy'}
                    />
                    <span className="art-card-chip">{a.category}</span>
                  </span>
                  <span className="art-card-body">
                    <TitleTag className="art-card-title glitchable">{a.title}</TitleTag>
                    <span className="art-card-excerpt">{a.excerpt}</span>
                    <span className="art-card-meta">
                      <span>{a.date}</span>
                      <span className="art-card-dot" aria-hidden="true">
                        ·
                      </span>
                      <span>{a.read}</span>
                    </span>
                  </span>
                </a>
              )
            })}
          </div>
        ) : (
          <div className="art-empty">
            <p>{ui.empty}</p>
            <button type="button" className="art-pill art-empty-reset" onClick={reset}>
              {ui.reset}
            </button>
          </div>
        )}
      </section>
    </>
  )
}
