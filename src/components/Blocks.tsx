/* Block renderer — turns the extracted v4 page blocks into React.
   Copy is verbatim (inner HTML preserved). Presentation is v5. */
import type { Block, Lang } from '../lib/site'
import { slogan } from '../lib/slogans'
import DotStream from './DotStream'
import ContactForm from './ContactForm'
import FaqAccordion, { type FaqEntry } from './FaqAccordion'
import ArticlesIndex from './ArticlesIndex'
import { ChannelLinks, CHANNEL_CAPTIONS } from './Chrome'
import HomeLionContactCta from './HomeLionContactCta'

function stripH3(html: string): string {
  return html.replace(/<h3[^>]*>.*?<\/h3>/s, '').trim()
}

/* Title effect everywhere (owner order 2026-12-03): the glitch treatment
   that the home services heading («شش خدمت، با Scope کتبی برای هر کدام»)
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
  '<path d="M4 5.5c0-.8.7-1.5 1.5-1.5h13c.8 0 1.5.7 1.5 1.5v13c0 .8-.7 1.5-1.5 1.5h-13c-.8 0-1.5-.7-1.5-1.5z"/><path d="M4 8.5h16M7 6.2h.01M9.5 6.2h.01M7.5 12h4v5h-4zM13.5 12h4M13.5 14.5h4M13.5 17h2"/><circle data-mark-accent cx="18" cy="6.2" r="1"/>',
  '<path d="M3.8 11.8c2.1-3.4 4.7-5.1 8-5.1s5.9 1.7 8.4 5.1c-2.5 3.6-5.3 5.4-8.4 5.4s-5.9-1.8-8-5.4z"/><circle cx="11.8" cy="11.8" r="2.1"/><path d="m15.4 15.8 4.8 4.1-1.1-6.2"/><circle data-mark-accent cx="12" cy="11.8" r=".7"/>',
  '<path d="M4.5 18.5h15M6.5 15.5l4-3.8 3.2 2.2 4.2-7"/><path d="m14.8 6.9 3.1-.3-.1 3.1M6.5 15.5V9"/><circle cx="6.5" cy="8" r="1.4"/><circle cx="10.5" cy="11.7" r="1.4"/><circle data-mark-accent cx="13.7" cy="13.9" r="1.4"/><circle cx="17.9" cy="6.9" r="1.4"/>',
  '<path d="M7 4.2h7.2l4.1 4.1v10.9c0 .8-.6 1.4-1.4 1.4H7c-.8 0-1.4-.6-1.4-1.4V5.6c0-.8.6-1.4 1.4-1.4z"/><path d="M14 4.5v4.1h4M8.8 12h7M8.8 15.1h5.2"/><path d="M3.5 8.7v10.7c0 .8.6 1.4 1.4 1.4h8.5"/><path d="m8.8 17.8 1.1.9 2.1-2.2"/><circle data-mark-accent cx="16.2" cy="12" r=".8"/>',
  '<path d="m12 3.3 7.1 2.9-.2 5.3c-.2 4.3-2.7 7.4-6.9 9.2-4.1-1.8-6.6-4.9-6.8-9.2L5 6.2z"/><path d="M9 11.1v-1a3 3 0 0 1 6 0v1M8.2 11.1h7.6v5.1H8.2z"/><path d="M12 13v1.4"/><circle data-mark-accent cx="12" cy="14.2" r=".55"/>',
  '<path d="M4.2 7.2c0-.8.7-1.5 1.5-1.5h9.6c.8 0 1.5.7 1.5 1.5v6.1c0 .8-.7 1.5-1.5 1.5H9l-3.8 3v-3.3a1.5 1.5 0 0 1-1-1.4z"/><path d="m9.5 9.1 3.4 1.8-3.4 1.8z"/><path d="m18.2 8.4 1.5-1.5M18.8 11h2M18.2 13.7l1.5 1.5"/><circle data-mark-accent cx="6.4" cy="8.2" r=".7"/>',
]

function withServiceIcon(html: string, index: number): string {
  const mark = SERVICE_ICON_MARKS[index]
  if (!mark) return html
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${mark}</svg>`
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
  return <FaqAccordion items={items} titleAs="h2" />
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
      // is a defect in the DOM, never content — skip it.
      if (!html.replace(/<[^>]+>/g, '').trim()) return null
      if (level === 2) {
        /* .glitchable restored 2026-11-06 (owner order: the glitch effects
           are back — «خیلی خوب بودن»). The v7 removal had fixed the
           Finder-heading double-vision, but the owner prefers the glitch;
           it stays on h1, eyebrow, lion AND section headings. */
        return <h2 key={key} className="glitchable" dangerouslySetInnerHTML={{ __html: html }} />
      }
      return <h3 key={key} className="glitchable" dangerouslySetInnerHTML={{ __html: html }} />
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
         borders, no padding and no 2-column field — and the process steps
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
      /* The contact side column ("other ways") gets the channel pills right
         after its heading — the contact options are not footer-only.
         v27 (owner order 2026-11-06): each pill carries its purpose text
         directly underneath it (no channel name — the pill already names
         it), and the three items stack VERTICALLY: Email, then Telegram,
         then WhatsApp. The three purpose sentences that used to sit below
         the pills are removed from the contact data — the captions carry
         that text now, so it is not duplicated. */
      const side = cls.includes('contact-side') ? (
        <ChannelLinks captions={CHANNEL_CAPTIONS[lang]} layout="vertical" />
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
      /* The contact form lives in the data as raw v4 <form> markup. Render
         the React form instead — same field names, same copy, but it
         submits with fetch and shows an inline success message rather than
         reloading to an empty form. The prerender still contains the form
         markup, so Netlify Forms detection registers it on deploy. */
      if (html.trim().startsWith('<form') && html.includes('data-contact-form')) {
        return <ContactForm key={key} lang={lang} />
      }
      /* The wrapper div carries NO class: the extractor stored the root
         element's class on the block as well as in the html, so the old
         code rendered e.g. <div class="service-link"><a
         class="service-link"> — a pill inside a pill, the "double button"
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
