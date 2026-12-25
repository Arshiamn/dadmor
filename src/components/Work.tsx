/* Work samples system (owner report 2026-12-04): the /work/ index is
   a design-gallery style showcase, large visuals, minimal chrome,
   category filter pills like the articles index, and every sample
   has its own detail page under /work/<slug>/ where it is shown in
   full. Service pages reuse the same cards for their samples
   sections. All copy comes verbatim from WORK_INDEX (the site's
   published sample texts); filtering is client-side only, so the
   prerender ships every card. */
import { useMemo, useState } from 'react'
import type { Lang } from '../lib/site'
import { WORK_INDEX, type WorkCategory, type WorkSample } from '../data/workIndex'

export function workHref(lang: Lang, slug: string): string {
  return lang === 'fa' ? `/work/${slug}/` : `/en/work/${slug}/`
}

function WorkCard({ s, lang, headingLevel = 3, priority = false }: { s: WorkSample; lang: Lang; headingLevel?: 2 | 3; priority?: boolean }) {
  const data = WORK_INDEX[lang]
  const cover = s.images[0]
  const TitleTag = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className={`wk-card-wrap${s.featured ? ' wk-card-wrap--featured' : ''}`}>
      <a className={`wk-card wk-card--${s.category}${s.featured ? ' wk-card-featured' : ''}`} href={workHref(lang, s.slug)}>
      <span className="wk-card-media">
        {cover.webp ? (
          <picture>
            {/* SEO batch 2026-12-08: 640w variant for small screens,
                generated beside each cover as <name>-640.webp. */}
            <source
              srcSet={`${cover.webp.replace(/\.webp$/, '-640.webp')} 640w, ${cover.webp} 1280w`}
              sizes="(max-width: 720px) 100vw, (max-width: 1200px) 50vw, 640px"
              type="image/webp"
            />
            <img src={cover.src} alt={cover.alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} width={cover.w} height={cover.h} />
          </picture>
        ) : (
          <img src={cover.src} alt={cover.alt} loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} width={cover.w} height={cover.h} />
        )}
        <span className="wk-card-chip">{data.categories[s.category]}</span>
        <span className="wk-card-view">{data.view}</span>
      </span>
      <span className="wk-card-body">
        <TitleTag className="wk-card-title glitchable">{s.title}</TitleTag>
        <span className="wk-card-kind">{s.kind}</span>
        <span className="wk-card-desc">{s.desc}</span>
      </span>
      </a>
      {s.external && (
        <a className="wk-card-live" href={s.external} target="_blank" rel="noopener">
          {data.liveSite}
        </a>
      )}
    </div>
  )
}

export function WorkIndex({ lang }: { lang: Lang }) {
  const data = WORK_INDEX[lang]
  const [filter, setFilter] = useState<WorkCategory | 'shop' | null>(null)

  const categories = useMemo(
    () => [...new Set(data.samples.map((s) => s.category))] as WorkCategory[],
    [data],
  )
  const visible = useMemo(
    () =>
      filter === 'shop'
        ? data.samples.filter((s) => s.shop)
        : filter
          ? data.samples.filter((s) => s.category === filter)
          : data.samples,
    [data, filter],
  )

  return (
    <section className="container wk-index">
      <div className="art-filter-row" role="group" aria-label={data.all}>
        <button
          type="button"
          className="art-pill"
          aria-pressed={filter === null}
          onClick={() => setFilter(null)}
        >
          {data.all}
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className="art-pill"
            aria-pressed={filter === c}
            onClick={() => setFilter(filter === c ? null : c)}
          >
            {data.categories[c]}
          </button>
        ))}
        <button
          type="button"
          className="art-pill"
          aria-pressed={filter === 'shop'}
          onClick={() => setFilter(filter === 'shop' ? null : 'shop')}
        >
          {data.shop}
        </button>
      </div>
      <div className="wk-grid">
        {visible.map((s, i) => (
          <WorkCard key={s.slug} s={s} lang={lang} headingLevel={3} priority={i === 0} />
        ))}
      </div>
    </section>
  )
}

export function WorkSamples({ lang, category }: { lang: Lang; category: WorkCategory }) {
  const data = WORK_INDEX[lang]
  const samples = data.samples.filter((s) => s.category === category)
  if (samples.length === 0) return null
  return (
    <div className="wk-grid wk-grid-section">
      {samples.map((s) => (
        <WorkCard key={s.slug} s={s} lang={lang} />
      ))}
    </div>
  )
}

export function WorkDetail({ lang, slug }: { lang: Lang; slug: string }) {
  const data = WORK_INDEX[lang]
  const s = data.samples.find((x) => x.slug === slug)
  if (!s) return null
  return (
    <>
      <section className="page-head container wk-head">
        <a className="wk-back" href={lang === 'fa' ? '/work/' : '/en/work/'}>
          {data.back}
        </a>
        <p className="wk-head-chip">{data.categories[s.category]}</p>
        <h1 className="glitchable">{s.title}</h1>
        <p className="wk-kind">{s.kind}</p>
        <p>{s.desc}</p>
        {s.labels.length > 0 && (
          <ul className="wk-labels">
            {s.labels.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
        {(s.external || s.pdf) && (
          <div className="btn-row">
            {s.external && (
              <a className="btn btn-primary" href={s.external} target="_blank" rel="noopener">
                {data.liveSite}
              </a>
            )}
            {s.pdf && (
              <a className="btn btn-primary" href={s.pdf} download>
                {s.pdfLabel ?? data.pdfBtn}
              </a>
            )}
          </div>
        )}
      </section>
      <section className="container wk-detail">
        <article className="work-item work-item-media">
          {s.images.map((im, i) => (
            <figure className="work-item-shot" key={i}>
              {im.webp ? (
                <picture>
                  <source srcSet={im.webp} type="image/webp" />
                  <img src={im.src} alt={im.alt} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} width={im.w} height={im.h} />
                </picture>
              ) : (
                <img src={im.src} alt={im.alt} loading={i === 0 ? 'eager' : 'lazy'} fetchPriority={i === 0 ? 'high' : undefined} width={im.w} height={im.h} />
              )}
            </figure>
          ))}
        </article>
      </section>
    </>
  )
}
