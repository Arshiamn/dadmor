/* Site data: the 35 v4 pages extracted verbatim into JSON
   (scripts/extract.py), plus the footer chrome. Copy is preserved exactly;
   the React layer only changes presentation. */

export type Lang = 'fa' | 'en'

export interface Block {
  t: string
  [key: string]: unknown
}

export interface PageData {
  path: string
  lang: Lang
  title: string
  description: string
  noindex?: boolean
  canonical: string
  hreflang: Record<string, string>
  og: Record<string, string>
  jsonld: unknown[]
  hero: {
    t: string
    eyebrow: string
    h1_html: string
    h1_text: string
    paragraphs: string[]
    ctas: { text: string; href: string; class: string }[]
    lion_html: string
  } | null
  blocks: Block[]
}

export interface ChromeData {
  columns: { heading: string; links: { text: string; href: string }[] }[]
  contacts: { text: string; href: string }[]
  tagline: string
}

/** Page metadata without the content: what the router needs up front
   (path, language, document title). The full data (hero + blocks) loads
   per route — see loadPageData. */
export interface PageMeta {
  path: string
  lang: Lang
  title: string
}

import pagesManifest from 'virtual:dadmor-pages-manifest'

export const PAGES_META: PageMeta[] = pagesManifest as PageMeta[]

/** "services/website-building/index.html" -> "/services/website-building/" */
export function pagePath(rel: string): string {
  if (rel === 'index.html') return '/'
  if (rel === '404.html') return '/404.html'
  return '/' + rel.replace(/\/index\.html$/, '/').replace(/\.html$/, '/')
}

export const META_BY_PATH: Record<string, PageMeta> = Object.fromEntries(
  PAGES_META.map((p) => [pagePath(p.path), p]),
)

export function metaForRoute(route: string): PageMeta | undefined {
  const norm = route === '' ? '/' : route.endsWith('/') ? route : route + '/'
  return META_BY_PATH[norm] ?? META_BY_PATH[route]
}

/* Full page data (performance, 2026-12-03): one lazy chunk per page
   instead of all 53 JSONs in the main bundle. The prerenderer registers
   every page up front (entry-server.tsx), so SSR renders synchronously
   from the cache; the client awaits the current route's chunk before
   first render (main.tsx) and fetches the rest on navigation, with an
   idle prefetch behind it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const pageLoaders = import.meta.glob<any>('../data/pages/*.json')
const pageCache = new Map<string, PageData>()

export function registerPageData(data: PageData): void {
  pageCache.set(data.path, data)
}

export function getCachedPageData(path: string): PageData | undefined {
  return pageCache.get(path)
}

// Admin drafts are intentionally local to this browser; production content
// continues to come from the checked-in JSON files and the normal build.
function applyDraft(data: PageData): void {
  if (typeof window === 'undefined') return
  try {
    const drafts = JSON.parse(localStorage.getItem('dadmor-admin-pages-v1') ?? '{}') as Record<string, PageData>
    const draft = drafts[data.path]
    if (draft && draft.lang === data.lang && Array.isArray(draft.blocks)) Object.assign(data, draft)
  } catch {
    // Ignore malformed local data and continue with the bundled site content.
  }
}

export async function loadPageData(meta: PageMeta): Promise<PageData> {
  const hit = pageCache.get(meta.path)
  if (hit) return hit
  const file = meta.path.replace(/\//g, '__').replace(/\.html$/, '.json')
  const loader = pageLoaders[`../data/pages/${file}`]
  if (!loader) throw new Error(`No page data module for ${meta.path}`)
  const mod = (await loader()) as { default?: PageData }
  const data = (mod.default ?? (mod as unknown as PageData)) as PageData
  applyDraft(data)
  pageCache.set(meta.path, data)
  return data
}

if (typeof window !== 'undefined') {
  try {
    const accent = localStorage.getItem('dadmor-accent')
    if (accent === 'blue' || accent === 'red' || accent === 'violet') document.documentElement.dataset.accent = accent
  } catch {
    // Ignore malformed local data.
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
import chromeJson from '../data/chrome.json'
export const CHROME = chromeJson as unknown as Record<Lang, ChromeData>

/** Nav labels, from the extracted v4 header (exact wording). */
export const NAV: Record<Lang, { text: string; href: string }[]> = {
  fa: [
    { text: 'خدمت ها', href: '/services/' },
    { text: 'مقالات', href: '/articles/' },
    { text: 'فرایند کار', href: '/process/' },
    { text: 'نمونه کار', href: '/work/' },
    { text: 'درباره ما', href: '/about/' },
    { text: 'پرسش ها', href: '/faq/' },
    { text: 'تماس', href: '/contact/' },
  ],
  en: [
    { text: 'Services', href: '/en/services/' },
    { text: 'Articles', href: '/en/articles/' },
    { text: 'Process', href: '/en/process/' },
    { text: 'Work', href: '/en/work/' },
    { text: 'About', href: '/en/about/' },
    { text: 'FAQ', href: '/en/faq/' },
    { text: 'Contact', href: '/en/contact/' },
  ],
}

/** The six services, for the header submenu (owner order 2026-12-03:
   clicking «خدمت ها» opens the list, each item goes straight to its
   service page). Labels are the service pages' own h1s. */
export const SERVICES_NAV: Record<Lang, { text: string; href: string }[]> = {
  fa: [
    { text: 'ساخت وب سایت', href: '/services/website-building/' },
    { text: 'طراحی رابط و تجربه کاربری', href: '/services/ui-ux-design/' },
    { text: 'طراحی مدل کسب وکار', href: '/services/business-model/' },
    { text: 'مستندسازی', href: '/services/documentation/' },
    { text: 'تست نفوذ', href: '/services/penetration-testing/' },
    { text: 'بازاریابی و تولید محتوا', href: '/services/marketing-content/' },
  ],
  en: [
    { text: 'Website building', href: '/en/services/website-building/' },
    { text: 'UI/UX design', href: '/en/services/ui-ux-design/' },
    { text: 'Business model design', href: '/en/services/business-model/' },
    { text: 'Documentation', href: '/en/services/documentation/' },
    { text: 'Penetration testing', href: '/en/services/penetration-testing/' },
    { text: 'Marketing and content', href: '/en/services/marketing-content/' },
  ],
}

/** Services dropdown data (owner order 2026-12-04: UFO Timeline is
   the base — a compact single-column dropdown: icon, title, one-line
   gloss; the two free tools sit in a hairline-separated footer zone).
   Titles are the SERVICES_NAV labels in nav order; descriptions are
   the services index's own one-liners, verbatim; icons are the
   homepage's own service marks (the tools carry the home tool cards'
   icons and lines), rendered bare like the homepage, no tiles. */
export interface MegaItem {
  href: string
  text: string
  desc: string
  icon: string
}

export interface MegaData {
  items: MegaItem[]
  tools: MegaItem[]
}

/* The service marks are the homepage's own SERVICE_ICON_MARKS
   (Blocks.tsx), copied verbatim: same artwork, same 1.55 stroke,
   same live-green accent dots, in the homepage's service order.
   The panel renders them bare inside a .row-icon span, exactly as
   the homepage services list and tool cards present them (owner
   verdict 2026-12-04: the panel's coloured tiles were rejected,
   «ایکون هاش همونایی که داخل سایت داریم رو وردار»). */
const SVC_ICON = (inner: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`

const ICON_WEBSITE = SVC_ICON(
  '<path d="M4 5.5c0-.8.7-1.5 1.5-1.5h13c.8 0 1.5.7 1.5 1.5v13c0 .8-.7 1.5-1.5 1.5h-13c-.8 0-1.5-.7-1.5-1.5z"/><path d="M4 8.5h16M7 6.2h.01M9.5 6.2h.01M7.5 12h4v5h-4zM13.5 12h4M13.5 14.5h4M13.5 17h2"/><circle data-mark-accent cx="18" cy="6.2" r="1"/>',
)
const ICON_UIUX = SVC_ICON(
  '<path d="M3.8 11.8c2.1-3.4 4.7-5.1 8-5.1s5.9 1.7 8.4 5.1c-2.5 3.6-5.3 5.4-8.4 5.4s-5.9-1.8-8-5.4z"/><circle cx="11.8" cy="11.8" r="2.1"/><path d="m15.4 15.8 4.8 4.1-1.1-6.2"/><circle data-mark-accent cx="12" cy="11.8" r=".7"/>',
)
const ICON_BUSINESS = SVC_ICON(
  '<path d="M4.5 18.5h15M6.5 15.5l4-3.8 3.2 2.2 4.2-7"/><path d="m14.8 6.9 3.1-.3-.1 3.1M6.5 15.5V9"/><circle cx="6.5" cy="8" r="1.4"/><circle cx="10.5" cy="11.7" r="1.4"/><circle data-mark-accent cx="13.7" cy="13.9" r="1.4"/><circle cx="17.9" cy="6.9" r="1.4"/>',
)
const ICON_DOCS = SVC_ICON(
  '<path d="M7 4.2h7.2l4.1 4.1v10.9c0 .8-.6 1.4-1.4 1.4H7c-.8 0-1.4-.6-1.4-1.4V5.6c0-.8.6-1.4 1.4-1.4z"/><path d="M14 4.5v4.1h4M8.8 12h7M8.8 15.1h5.2"/><path d="M3.5 8.7v10.7c0 .8.6 1.4 1.4 1.4h8.5"/><path d="m8.8 17.8 1.1.9 2.1-2.2"/><circle data-mark-accent cx="16.2" cy="12" r=".8"/>',
)
const ICON_PENTEST = SVC_ICON(
  '<path d="m12 3.3 7.1 2.9-.2 5.3c-.2 4.3-2.7 7.4-6.9 9.2-4.1-1.8-6.6-4.9-6.8-9.2L5 6.2z"/><path d="M9 11.1v-1a3 3 0 0 1 6 0v1M8.2 11.1h7.6v5.1H8.2z"/><path d="M12 13v1.4"/><circle data-mark-accent cx="12" cy="14.2" r=".55"/>',
)
const ICON_MARKETING = SVC_ICON(
  '<path d="M4.2 7.2c0-.8.7-1.5 1.5-1.5h9.6c.8 0 1.5.7 1.5 1.5v6.1c0 .8-.7 1.5-1.5 1.5H9l-3.8 3v-3.3a1.5 1.5 0 0 1-1-1.4z"/><path d="m9.5 9.1 3.4 1.8-3.4 1.8z"/><path d="m18.2 8.4 1.5-1.5M18.8 11h2M18.2 13.7l1.5 1.5"/><circle data-mark-accent cx="6.4" cy="8.2" r=".7"/>',
)
const ICON_ESTIMATOR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.6 17.2a7.6 7.6 0 1 1 14.8 0"/><path d="M3.6 17.2h16.8"/><path d="M6.3 13.9l1 .6M17.7 13.9l-1 .6M12 10v1.2"/><path d="m12 17.2 4-4.6"/><circle cx="12" cy="17.2" r="1.2"/><circle data-mark-accent cx="16" cy="12.6" r=".95"/></svg>'
const ICON_SECURITY =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.3 7.1 2.9-.2 5.3c-.2 4.3-2.7 7.4-6.9 9.2-4.1-1.8-6.6-4.9-6.8-9.2L5 6.2z"/><circle cx="11" cy="10.8" r="3.1"/><path d="m13.2 13 2.4 2.4"/><circle data-mark-accent cx="11" cy="10.8" r=".7"/></svg>'

export const SERVICES_MEGA: Record<Lang, MegaData> = {
  fa: {
    items: [
      {
        href: '/services/website-building/',
        text: 'ساخت وب سایت',
        desc: 'وب سایتی که ساختار دارد: مدل سازی، ساخت و تحویل با مستند، تا بعد از روز لانچ هم کار کند.',
        icon: ICON_WEBSITE,
      },
      {
        href: '/services/ui-ux-design/',
        text: 'طراحی رابط و تجربه کاربری',
        desc: 'رابطی که از روی وظیفه کاربر و شواهد تصمیم گرفته شده، به صورت سیستمی که توسعه دهنده واقعاً بتواند بسازد.',
        icon: ICON_UIUX,
      },
      {
        href: '/services/business-model/',
        text: 'طراحی مدل کسب وکار',
        desc: 'مدلی که می شود آزمایشش کرد: فرضیات، منطق درآمد و معیار ادامه یا توقف، نه فقط یک پیچ دک قانع کننده.',
        icon: ICON_BUSINESS,
      },
      {
        href: '/services/documentation/',
        text: 'مستندسازی',
        desc: 'مستندی که نگهدارنده بعدی بتواند با آن کار کند: مخاطب، قالب و قانون به روزرسانی مشخص.',
        icon: ICON_DOCS,
      },
      {
        href: '/services/penetration-testing/',
        text: 'تست نفوذ',
        desc: 'تست دستی با Scope امضاشده، گزارش امتیازدهی شده با CVSS و بازتست؛ اثبات اینکه چه چیزی تست شد و چه چیزی نشد.',
        icon: ICON_PENTEST,
      },
      {
        href: '/services/marketing-content/',
        text: 'بازاریابی و تولید محتوا',
        desc: 'ویدیو، متن و سئو که از همان ساختار محصول ساخته شده اند، تا کار را توضیح دهند نه اینکه فقط تزئینش کنند.',
        icon: ICON_MARKETING,
      },
    ],
    tools: [
      {
        href: '/tools/estimator/',
        text: 'برآوردگر پروژه',
        desc: 'چند سؤال درباره پروژه، و یک Brief Scope قابل چاپ با باند تلاش S، M یا L و دلیلش. قیمت و تاریخ تحویل نمی دهد.',
        icon: ICON_ESTIMATOR,
      },
      {
        href: '/tools/security-check/',
        text: 'خودارزیابی امنیت',
        desc: 'دوازده سؤال ساده درباره عادت های امنیتی، با امتیاز شفاف و کارهای بعدی به ترتیب. سیستم شما را تست نمی کند و جای تست نفوذ را نمی گیرد.',
        icon: ICON_SECURITY,
      },
    ],
  },
  en: {
    items: [
      {
        href: '/en/services/website-building/',
        text: 'Website building',
        desc: 'A website with structure: modeled, built, and handed over with documentation, so it keeps working after launch day.',
        icon: ICON_WEBSITE,
      },
      {
        href: '/en/services/ui-ux-design/',
        text: 'UI/UX design',
        desc: 'Interfaces decided by user tasks and evidence, delivered as a system developers can actually build from.',
        icon: ICON_UIUX,
      },
      {
        href: '/en/services/business-model/',
        text: 'Business model design',
        desc: 'A model you can test: assumptions, revenue logic, and kill/continue criteria, not just a convincing pitch deck.',
        icon: ICON_BUSINESS,
      },
      {
        href: '/en/services/documentation/',
        text: 'Documentation',
        desc: 'Documents the next maintainer can use, with a named audience, format, and update rule.',
        icon: ICON_DOCS,
      },
      {
        href: '/en/services/penetration-testing/',
        text: 'Penetration testing',
        desc: 'A manual, scoped test with a CVSS-scored report and a retest: proof of what was tested, and what was not.',
        icon: ICON_PENTEST,
      },
      {
        href: '/en/services/marketing-content/',
        text: 'Marketing and content',
        desc: 'Video, text, and SEO built from the same structure as the product, so content explains the work instead of decorating it.',
        icon: ICON_MARKETING,
      },
    ],
    tools: [
      {
        href: '/en/tools/estimator/',
        text: 'Project estimator',
        desc: 'A few questions about your project, and a printable scoped brief with an S, M or L effort band and the reason for it. It gives no price and no delivery date.',
        icon: ICON_ESTIMATOR,
      },
      {
        href: '/en/tools/security-check/',
        text: 'Security self-check',
        desc: 'Twelve plain questions about your security habits, with a transparent score and next actions in order. It does not test your system and does not replace a penetration test.',
        icon: ICON_SECURITY,
      },
    ],
  },
}

export const CTA_ESTIMATOR: Record<Lang, { text: string; href: string }> = {
  fa: { text: 'برآوردگر پروژه', href: '/tools/estimator/' },
  en: { text: 'Project estimator', href: '/en/tools/estimator/' },
}

export const THEME_LABELS: Record<Lang, { toDark: string; toLight: string; openMenu: string; closeMenu: string }> = {
  fa: {
    toDark: 'تغییر به حالت تاریک',
    toLight: 'تغییر به حالت روشن',
    openMenu: 'باز کردن منو',
    closeMenu: 'بستن منو',
  },
  en: {
    toDark: 'Switch to dark mode',
    toLight: 'Switch to light mode',
    openMenu: 'Open menu',
    closeMenu: 'Close menu',
  },
}

/** The equivalent page in the other language. */
export function otherLangPath(path: string, lang: Lang): string {
  if (lang === 'fa') {
    return path === '/' ? '/en/' : '/en' + path
  }
  return path === '/en/' ? '/' : path.replace(/^\/en/, '') || '/'
}

/** Contact values (owner-confirmed). */
export const CONTACT = {
  whatsapp: 'https://wa.me/989391400826',
  whatsappLabel: '+98 939 140 0826',
  email: 'roar@dadmor.com',
  telegram: 'https://t.me/dadmor_ai',
  telegramHandle: '@dadmor_ai',
  siteUrl: 'https://dadmor.com',
}
