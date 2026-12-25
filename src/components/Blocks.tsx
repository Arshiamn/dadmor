/* Block renderer, turns the extracted v4 page blocks into React.
   Copy is verbatim (inner HTML preserved). Presentation is v5. */
import type { Block, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import DotStream from './DotStream'
import ContactForm from './ContactForm'
import FaqAccordion, { type FaqEntry } from './FaqAccordion'
import ArticlesIndex from './ArticlesIndex'
import { WorkIndex, WorkDetail, WorkSamples } from './Work'
import type { WorkCategory } from '../data/workIndex'
import { ChannelIndex, CHANNEL_CAPTIONS } from './Chrome'
import HomeLionContactCta from './HomeLionContactCta'

function stripH3(html: string): string {
  return html.replace(/<h3[^>]*>.*?<\/h3>/s, '').trim()
}

/* Title effect everywhere (owner order 2026-12-03): the glitch treatment
   that the home services heading («هشت خدمت، با محدوده کار کتبی برای هر کدام»)
   carries belongs on EVERY title on the site. Heading blocks get the
   class in JSX; headings that live inside extracted raw/list/cards HTML
   (page-head h1s, work-item titles, process step h2s, service-row h3s)
   get it injected here so no title renders without it. */
function withGlitch(html: string): string {
  return html.replace(/<(h[123])((?:\s[^>]*)?)>/g, (m, tag: string, attrs: string) => {
    if (!attrs) return `<${tag} class="glitchable">`
    if (/class="[^"]*\bglitchable\b/.test(attrs)) return m
    if (/class="[^"]*"/.test(attrs)) {
      return `<${tag}${attrs.replace(/class="([^"]*)"/, 'class="$1 glitchable"')}>`
    }
    return `<${tag} class="glitchable"${attrs}>`
  })
}

const SERVICE_ICON_MARKS = [
  '<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M4 8.5h16\"/><circle cx=\"7\" cy=\"6.25\" r=\"0.8\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10\" cy=\"6.25\" r=\"0.8\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"7\" y=\"11.5\" width=\"4\" height=\"6\" rx=\"0.8\"/><path d=\"M13.8 12.5h3.7M13.8 15h3.7M13.8 17.5h2.2\"/><circle data-mark-accent cx=\"17.2\" cy=\"6.25\" r=\"1\"/>',
  '<path d=\"M3 12c2.6-4 5.7-6 9-6s6.4 2 9 6c-2.6 4-5.7 6-9 6s-6.4-2-9-6z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><circle data-mark-accent cx=\"12\" cy=\"12\" r=\"0.95\"/>',
  '<path d=\"M4.5 19.5h15.5\"/><path d=\"M6.5 15.8l3.8-4 3.3 1.8 4.2-6.4\"/><path d=\"M15 7.2h2.8v2.8\"/><circle cx=\"6.5\" cy=\"15.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10.3\" cy=\"11.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/><circle data-mark-accent cx=\"13.6\" cy=\"13.6\" r=\"1.3\"/>',
  '<path d=\"M7.5 3.5h6l5 5v10.5a1.5 1.5 0 0 1-1.5 1.5H7.5A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.5z\"/><path d=\"M13.5 3.5v5h5\"/><path d=\"M9 12.2h5.2M9 15.2h4\"/><path d=\"M9 17.6l1.6 1.6 2.8-2.9\"/><circle data-mark-accent cx=\"16.3\" cy=\"12.2\" r=\"0.85\"/>',
  '<path d=\"M12 3.2l6.8 2.7v5.3c0 4.6-2.8 7.9-6.8 9.6-4-1.7-6.8-5-6.8-9.6V5.9z\"/><path d=\"M9.3 11V9.4a2.7 2.7 0 0 1 5.4 0V11\"/><rect x=\"8\" y=\"11\" width=\"8\" height=\"5.8\" rx=\"1.2\"/><circle data-mark-accent cx=\"12\" cy=\"13.9\" r=\"0.95\"/>',
  '<path d=\"M5.5 5.5h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-5.6l-3.4 3.4v-3.4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z\"/><path d=\"M9.3 8l4.2 2.5-4.2 2.5z\"/><path d=\"M19.1 7.6l1.7-1.7M19.9 10.5h2.3M19.1 13.4l1.7 1.7\"/><circle data-mark-accent cx=\"6.3\" cy=\"8.1\" r=\"0.75\"/>',
  '<path d=\"m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14\"/><circle data-mark-accent cx=\"12\" cy=\"12\" r=\"1\"/>',
  '<circle cx=\"12\" cy=\"12\" r=\"3.5\"/><path d=\"M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.1 2.1m9.8 9.8L19 19m0-14-2.1 2.1M7.1 16.9 5 19\"/><circle data-mark-accent cx=\"12\" cy=\"12\" r=\"1\"/>',
]

/* Per-service icon colours (owner-approved, 2026-12-04; app and agent
   added 2026-12-11 in the same colours the navbar already uses): each
   homepage service mark renders in its own colour; the small accent
   dot stays live green on all eight (CSS: [data-mark-accent]). */
const SERVICE_ICON_COLORS = ['var(--icon-1)', 'var(--icon-2)', 'var(--icon-3)', 'var(--icon-4)', 'var(--icon-5)', 'var(--icon-6)', 'var(--icon-7)', 'var(--icon-8)']

function withServiceIcon(html: string, index: number): string {
  const mark = SERVICE_ICON_MARKS[index]
  if (!mark) return html
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style=\"color:${SERVICE_ICON_COLORS[index]}\">${mark}</svg>`
  return html.replace(/(<span class="row-icon"[^>]*>).*?(<\/span>)/s, `$1${svg}$2`)
}

function FaqItem({ q, aHtml }: { q: string; aHtml: string }) {
  // Fallback for a stray faq-item block outside the home FAQ grid (the
  // grid itself is intercepted in the group renderer and becomes a
  // Dissolve accordion, owner order 2026-12-04): static h3 + answer,
  // always visible, as the home FAQ was in v4.
  return (
    <div className="home-faq-item">
      <h3 className="glitchable">{q}</h3>
      <div dangerouslySetInnerHTML={{ __html: stripH3(aHtml) }} />
    </div>
  )
}

/* Q&A sections run on the Dissolve accordion (owner order 2026-12-04,
   replacing the v4-style FaqGroup toggle). A faq-list group (the FAQ
   page, the six service pages) becomes ONE accordion: the question is
   the item's heading text, the answer is the item's remaining blocks,
   rendered exactly as before. Copy is untouched; only the presentation
   component changed. */
function FaqListAccordion({ inner, lang }: { inner: Block[]; lang: Lang }) {
  const items: FaqEntry[] = inner
    .filter((b) => b.t === 'group' && ((b.class as string) ?? '').split(' ').includes('faq-item'))
    .map((item, i) => {
      const blocks = (item.blocks as Block[]) ?? []
      const heading = blocks.find((b) => b.t === 'heading')
      const q = String((heading?.html as string) ?? '').replace(/<[^>]+>/g, '')
      const answer = blocks.filter((b) => b !== heading)
      return {
        value: `q${i + 1}`,
        title: q,
        content: <>{answer.map((ab, j) => renderBlock(ab, j, lang))}</>,
      }
    })
  return <FaqAccordion items={items} titleAs="h3" />
}

/* Article FAQ sections carry their Q&A as one raw HTML list
   (.art-faq-item > h3 + p..., uniform across all articles, FA and EN):
   split it back into entries for the same accordion. The answer HTML
   stays verbatim, only the wrapping presentation changes. */
function ArticleFaq({ html }: { html: string }) {
  const items: FaqEntry[] = html
    .split('<div class="art-faq-item">')
    .slice(1)
    .map((part, i) => {
      const m = part.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)
      const title = (m ? m[1] : '').replace(/<[^>]+>/g, '')
      const rest = m ? part.slice((m.index ?? 0) + m[0].length) : part
      const answerHtml = rest.replace(/(<\/div>\s*)+$/, '').trim()
      return {
        value: `q${i + 1}`,
        title,
        content: <div dangerouslySetInnerHTML={{ __html: answerHtml }} />,
      }
    })
  return <FaqAccordion items={items} />
}

export function renderBlock(b: Block, key: number, lang: Lang): React.ReactNode {
  switch (b.t) {
    case 'heading': {
      const level = (b.level as number) ?? 2
      const html = slogan(b.html as string)
      // v4 leaves some headings empty (the finder h2); an empty heading
      // is a defect in the DOM, never content, skip it.
      if (!html.replace(/<[^>]+>/g, '').trim()) return null
      if (level === 2) {
        /* .glitchable restored 2026-11-06 (owner order: the glitch effects
           are back, «خیلی خوب بودن»). The v7 removal had fixed the
           Finder-heading double-vision, but the owner prefers the glitch;
           it stays on h1, eyebrow, lion AND section headings. */
        return <h2 key={key} className="glitchable" dangerouslySetInnerHTML={{ __html: html }} />
      }
      return <h3 key={key} className={b.visual === 2 ? 'glitchable seo-h2-visual' : 'glitchable'} dangerouslySetInnerHTML={{ __html: html }} />
    }
    case 'p': {
      const html = (b.html as string) ?? ''
      if (!html.replace(/<[^>]+>/g, '').trim() && !/<(img|svg|video|iframe)/.test(html)) return null
      return <p key={key} dangerouslySetInnerHTML={{ __html: html }} />
    }
    case 'list': {
      const items = b.items as string[]
      const Tag = b.ordered ? 'ol' : 'ul'
      /* The extractor drops the <ul>/<li> classes, so the legacy row
         styles never applied: the home services rendered as a plain
         bulleted list (the violet dots in the owner's screenshot) with no
         borders, no padding and no 2-column field, and the process steps
         lost their step styling too. Restore the classes by content:
         service rows carry service-row-main, process steps carry step-head.
         Plain content lists keep their bullets/numbers. */
      const isServiceList = items.some((it) => it.includes('service-row-main'))
      const isProcessList = items.some((it) => it.includes('step-head'))
      const ulClass = isServiceList ? 'service-list' : isProcessList ? 'process-list' : undefined
      const liClass = isServiceList ? 'service-row' : isProcessList ? 'process-step' : undefined
      return (
        <Tag key={key} className={ulClass}>
          {items.map((it, i) => (
            <li key={i} className={liClass} dangerouslySetInnerHTML={{ __html: withGlitch(isServiceList ? withServiceIcon(it, i) : it) }} />
          ))}
        </Tag>
      )
    }
    case 'table': {
      const headers = (b.headers as string[]) ?? []
      const rows = (b.rows as string[][]) ?? []
      return (
        <table key={key}>
          {headers.length > 0 && (
            <thead>
              <tr>
                {headers.map((h, i) => (
                  <th key={i} dangerouslySetInnerHTML={{ __html: h }} />
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j} dangerouslySetInnerHTML={{ __html: c }} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )
    }
    case 'cards': {
      const items = (b.items as { html: string }[]) ?? []
      return (
        <div
          key={key}
          dangerouslySetInnerHTML={{ __html: withGlitch(items.map((i) => i.html).join('')) }}
        />
      )
    }
    case 'faq-item':
      return <FaqItem key={key} q={b.q as string} aHtml={b.a_html as string} />
    case 'divider':
      return <DotStream key={key} />
    case 'group': {
      const cls = (b.class as string) ?? ''
      const inner = (b.blocks as Block[]) ?? []
      // The contact form's fallback + success notices are state UI of the
      // React form now (ContactForm shows its own success/failure panels);
      // rendering them always made the page claim "the form is not
      // connected" (QA FAIL), so they are not rendered at all.
      if (cls.includes('form-fallback') || cls.includes('form-success')) {
        return null
      }
      // The extracted service data includes heading-only deliverables groups;
      // suppress these until there is actual content rather than showing a
      // dangling heading and an empty padded section.
      if (cls.split(' ').includes('service-section') && inner.length === 1 && inner[0].t === 'heading') {
        return null
      }
      // Q&A sections run on the Dissolve accordion (owner order
      // 2026-12-04). A faq-list (FAQ page, service pages) becomes one
      // accordion over its faq-item groups; the home FAQ grid becomes
      // one accordion over its faq-item blocks; an article FAQ section
      // keeps its heading and turns its raw Q&A list into the same
      // accordion. A stray faq-item group outside a faq-list (none in
      // the current data) falls through to the plain section render,
      // which shows its heading and answer statically.
      if (cls.split(' ').includes('faq-list')) {
        return (
          <section key={key} className={cls}>
            <FaqListAccordion inner={inner} lang={lang} />
          </section>
        )
      }
      if (cls.split(' ').includes('home-faq-grid')) {
        const items: FaqEntry[] = inner
          .filter((b) => b.t === 'faq-item')
          .map((b, i) => ({
            value: `q${i + 1}`,
            title: b.q as string,
            content: <div dangerouslySetInnerHTML={{ __html: stripH3(b.a_html as string) }} />,
          }))
        if (items.length) {
          return (
            <section key={key} className={cls}>
              <FaqAccordion items={items} />
            </section>
          )
        }
      }
      if (cls.split(' ').includes('art-faq')) {
        return (
          <section key={key} className={cls}>
            {inner.map((ib, i) =>
              ib.t === 'raw' && ((ib.html as string) ?? '').includes('art-faq-list') ? (
                <ArticleFaq key={i} html={ib.html as string} />
              ) : (
                renderBlock(ib, i, lang)
              ),
            )}
          </section>
        )
      }
      /* The contact page's channels section ("other ways") gets the
         channel index right after its heading, the contact options are
         not footer-only. v27 (owner order 2026-11-06) stacked the three
         channels VERTICALLY (Email, then Telegram, then WhatsApp), each
         with its purpose caption; the redesign of 2026-12-04 keeps that
         order and those captions but presents them as an editorial
         index of large hairline rows (ChannelIndex) instead of pills,
         which the owner read as AI-generated. The three purpose
         sentences stay out of the contact data, the captions carry
         that text, so it is not duplicated. */
      const side = cls.includes('contact-side') ? (
        <ChannelIndex captions={CHANNEL_CAPTIONS[lang]} lang={lang} />
      ) : null
      const isHomeContact = cls.split(' ').includes('home-contact')
      const rendered = inner.map((ib, i) =>
        isHomeContact && ib.t === 'cta' ? (
          <HomeLionContactCta key={i} href={ib.href as string} lang={lang} />
        ) : (
          renderBlock(ib, i, lang)
        ),
      )
      return (
        <section key={key} className={cls}>
          {rendered[0]}
          {side}
          {rendered.slice(1)}
        </section>
      )
    }
    case 'cta': {
      const href = b.href as string
      const external = /^https?:/.test(href)
      return external ? (
        <a key={key} className={b.class as string} href={href} target="_blank" rel="noreferrer">
          {b.text as string}
        </a>
      ) : (
        <a key={key} className={b.class as string} href={href}>
          {b.text as string}
        </a>
      )
    }
    case 'raw': {
      const html = (b.html as string) ?? ''
      // The service-finder JSON payload and no-JS notes are handled by
      // React components instead; never render <script> tags.
      // The finder root div is also React-managed (ServicesPage).
      if (/^\s*<(script|noscript)/i.test(html)) return null
      if (html.includes('data-finder')) return null
      /* The articles index is React-managed too (search + category
         filter): the page data carries only the marker, the component
         renders the masthead, controls and cards from ARTICLES_INDEX. */
      if (html.includes('data-articles-index')) {
        return <ArticlesIndex key={key} lang={lang} />
      }
      /* The work samples system is React-managed too (owner report
         2026-12-04): the /work/ index (showcase grid + category
         filter), each sample's detail page, and the service pages'
         samples sections all render from WORK_INDEX; the page data
         carries only the marker. */
      if (html.includes('data-work-index')) {
        return <WorkIndex key={key} lang={lang} />
      }
      const workDetail = html.match(/data-work-detail="([^"]+)"/)
      if (workDetail) {
        return <WorkDetail key={key} lang={lang} slug={workDetail[1]} />
      }
      const workSamples = html.match(/data-work-samples="([^"]+)"/)
      if (workSamples) {
        return <WorkSamples key={key} lang={lang} category={workSamples[1] as WorkCategory} />
      }
      /* The contact form lives in the data as raw v4 <form> markup. Render
         the React form instead, same field names, same copy, but it
         submits with fetch and shows an inline success message rather than
         reloading to an empty form. The prerender still contains the form
         markup, so Netlify Forms detection registers it on deploy. */
      if (html.trim().startsWith('<form') && html.includes('data-contact-form')) {
        return <ContactForm key={key} lang={lang} />
      }
      /* The wrapper div carries NO class: the extractor stored the root
         element's class on the block as well as in the html, so the old
         code rendered e.g. <div class="service-link"><a
         class="service-link">, a pill inside a pill, the "double button"
         the owner reported (also on work-item cards and the copy button).
         The inner element already carries every class it needs. */
      return <div key={key} dangerouslySetInnerHTML={{ __html: withGlitch(html) }} />
    }
    default:
      return null
  }
}

export default function Blocks({ blocks, lang }: { blocks: Block[]; lang: Lang }) {
  return <>{blocks.map((b, i) => renderBlock(b, i, lang))}</>
}
