/* Work samples system (owner report 2026-12-04): the /work/ index is
   a design-gallery style showcase — large visuals, minimal chrome,
   category filter pills like the articles index — and every sample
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

function WorkCard({ s, lang, headingLevel = 3 }: { s: WorkSample; lang: Lang; headingLevel?: 2 | 3 }) {
  const data = WORK_INDEX[lang]
  const cover = s.images[0]
  const TitleTag = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <a className={`wk-card wk-card--${s.category}${s.featured ? ' wk-card-featured' : ''}`} href={workHref(lang, s.slug)}>
      <span className="wk-card-media">
        {cover.webp ? (
          <picture>
            <source srcSet={cover.webp} type="image/webp" />
            <img src={cover.src} alt={cover.alt} loading="lazy" width={cover.w} height={cover.h} />
          </picture>
        ) : (
          <img src={cover.src} alt={cover.alt} loading="lazy" width={cover.w} height={cover.h} />
        )}
        <span className="wk-card-chip">{data.categories[s.category]}</span>
        <span className="wk-card-view">{data.view}</span>
      </span>
      <span className="wk-card-body">
        <TitleTag className="wk-card-title glitchable">{s.title}</TitleTag>
        <span className="wk-card-kind">{s.kind}</span>
        <span className="wk-card-desc">{s.desc}</span>
        {s.category === 'website' && (
          <span className="dot-tag">
            <span className="dot-ring dot-d3" aria-hidden="true"></span>
            {data.verified}
          </span>
        )}
      </span>
    </a>
  )
}

export function WorkIndex({ lang }: { lang: Lang }) {
  const data = WORK_INDEX[lang]
  const [category, setCategory] = useState<WorkCategory | null>(null)

  const categories = useMemo(
    () => [...new Set(data.samples.map((s) => s.category))] as WorkCategory[],
    [data],
  )
  const visible = useMemo(
    () => (category ? data.samples.filter((s) => s.category === category) : data.samples),
    [data, category],
  )

  return (
    <section className="container wk-index">
      <div className="art-filter-row" role="group" aria-label={data.all}>
        <button
          type="button"
          className="art-pill"
          aria-pressed={category === null}
          onClick={() => setCategory(null)}
        >
          {data.all}
        </button>
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            className="art-pill"
            aria-pressed={category === c}
            onClick={() => setCategory(category === c ? null : c)}
          >
            {data.categories[c]}
          </button>
        ))}
      </div>
      <p className="wk-note">{data.note}</p>
      <div className="wk-grid">
        {visible.map((s) => (
          <WorkCard key={s.slug} s={s} lang={lang} headingLevel={2} />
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
        {s.category === 'website' && (
          <p>
            <span className="dot-tag">
              <span className="dot-ring dot-d3" aria-hidden="true"></span>
              {data.verified}
            </span>
          </p>
        )}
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
                {data.pdfBtn}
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
                  <img src={im.src} alt={im.alt} loading={i === 0 ? undefined : 'lazy'} width={im.w} height={im.h} />
                </picture>
              ) : (
                <img src={im.src} alt={im.alt} loading={i === 0 ? undefined : 'lazy'} width={im.w} height={im.h} />
              )}
            </figure>
          ))}
        </article>
      </section>
    </>
  )
}
