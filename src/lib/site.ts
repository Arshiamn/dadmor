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

/** Services MEGA panel data (owner order 2026-12-04: a combination of
   the UFO Timeline, Velt, Ruul and Featurebase navbars she picked).
   Titles are the SERVICES_NAV labels; descriptions are the services
   index's own one-liners, verbatim; icons are the services index's own
   SVGs (the tools carry the home tool cards' icons and lines). `acc`
   picks the row tile's accent, all derived from the brand hues. */
export interface MegaItem {
  href: string
  text: string
  desc: string
  acc: 'violet' | 'bright' | 'warm' | 'live' | 'blend' | 'mauve'
  icon: string
}

export interface MegaData {
  groups: { heading: string; items: MegaItem[] }[]
  allLabel: string
  toolsHeading: string
  tools: MegaItem[]
  bandLabel: string
}

const SVC_ICON = (inner: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`

const ICON_WEBSITE = SVC_ICON(
  '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17"/><path d="M12 3.5c2.7 2.4 4 5.2 4 8.5s-1.3 6.1-4 8.5c-2.7-2.4-4-5.2-4-8.5s1.3-6.1 4-8.5z"/>',
)
const ICON_UIUX = SVC_ICON('<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>')
const ICON_BUSINESS = SVC_ICON('<path d="M6 20v-6M12 20V6M18 20v-9"/><path d="M3 20h18"/>')
const ICON_DOCS = SVC_ICON('<path d="M6 2.5h8L19 8v13.5H6V2.5z"/><path d="M13.5 2.5V8H19"/><path d="M9 12.5h6M9 16h6"/>')
const ICON_PENTEST = SVC_ICON(
  '<path d="M12 2.5 19 5.5v6c0 5-3.2 8.4-7 10-3.8-1.6-7-5-7-10v-6l7-3z"/><path d="m8.8 11.8 2.3 2.3 4.2-4.4"/>',
)
const ICON_MARKETING = SVC_ICON('<path d="m3 11 18-6v12L3 11z"/><path d="M7 15.5V19a1.5 1.5 0 0 0 3 0v-3"/>')
const ICON_ESTIMATOR =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.6 17.2a7.6 7.6 0 1 1 14.8 0"/><path d="M3.6 17.2h16.8"/><path d="M6.3 13.9l1 .6M17.7 13.9l-1 .6M12 10v1.2"/><path d="m12 17.2 4-4.6"/><circle cx="12" cy="17.2" r="1.2"/><circle data-mark-accent cx="16" cy="12.6" r=".95"/></svg>'
const ICON_SECURITY =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.3 7.1 2.9-.2 5.3c-.2 4.3-2.7 7.4-6.9 9.2-4.1-1.8-6.6-4.9-6.8-9.2L5 6.2z"/><circle cx="11" cy="10.8" r="3.1"/><path d="m13.2 13 2.4 2.4"/><circle data-mark-accent cx="11" cy="10.8" r=".7"/></svg>'

export const SERVICES_MEGA: Record<Lang, MegaData> = {
  fa: {
    groups: [
      {
        heading: 'ساخت و طراحی',
        items: [
          {
            href: '/services/website-building/',
            text: 'ساخت وب سایت',
            desc: 'وب سایتی که ساختار دارد: مدل سازی، ساخت و تحویل با مستند، تا بعد از روز لانچ هم کار کند.',
            acc: 'violet',
            icon: ICON_WEBSITE,
          },
          {
            href: '/services/ui-ux-design/',
            text: 'طراحی رابط و تجربه کاربری',
            desc: 'رابطی که از روی وظیفه کاربر و شواهد تصمیم گرفته شده، به صورت سیستمی که توسعه دهنده واقعاً بتواند بسازد.',
            acc: 'bright',
            icon: ICON_UIUX,
          },
          {
            href: '/services/business-model/',
            text: 'طراحی مدل کسب وکار',
            desc: 'مدلی که می شود آزمایشش کرد: فرضیات، منطق درآمد و معیار ادامه یا توقف، نه فقط یک پیچ دک قانع کننده.',
            acc: 'warm',
            icon: ICON_BUSINESS,
          },
        ],
      },
      {
        heading: 'امنیت، محتوا و مستند',
        items: [
          {
            href: '/services/penetration-testing/',
            text: 'تست نفوذ',
            desc: 'تست دستی با Scope امضاشده، گزارش امتیازدهی شده با CVSS و بازتست؛ اثبات اینکه چه چیزی تست شد و چه چیزی نشد.',
            acc: 'live',
            icon: ICON_PENTEST,
          },
          {
            href: '/services/marketing-content/',
            text: 'بازاریابی و تولید محتوا',
            desc: 'ویدیو، متن و سئو که از همان ساختار محصول ساخته شده اند، تا کار را توضیح دهند نه اینکه فقط تزئینش کنند.',
            acc: 'blend',
            icon: ICON_MARKETING,
          },
          {
            href: '/services/documentation/',
            text: 'مستندسازی',
            desc: 'مستندی که نگهدارنده بعدی بتواند با آن کار کند: مخاطب، قالب و قانون به روزرسانی مشخص.',
            acc: 'mauve',
            icon: ICON_DOCS,
          },
        ],
      },
    ],
    allLabel: 'همه خدمت ها',
    toolsHeading: 'ابزارهای رایگان',
    tools: [
      {
        href: '/tools/estimator/',
        text: 'برآوردگر پروژه',
        desc: 'چند سؤال درباره پروژه، و یک Brief Scope قابل چاپ با باند تلاش S، M یا L و دلیلش. قیمت و تاریخ تحویل نمی دهد.',
        acc: 'violet',
        icon: ICON_ESTIMATOR,
      },
      {
        href: '/tools/security-check/',
        text: 'خودارزیابی امنیت',
        desc: 'دوازده سؤال ساده درباره عادت های امنیتی، با امتیاز شفاف و کارهای بعدی به ترتیب. سیستم شما را تست نمی کند و جای تست نفوذ را نمی گیرد.',
        acc: 'live',
        icon: ICON_SECURITY,
      },
    ],
    bandLabel: 'برآوردگر پروژه را باز کنید',
  },
  en: {
    groups: [
      {
        heading: 'Build and design',
        items: [
          {
            href: '/en/services/website-building/',
            text: 'Website building',
            desc: 'A website with structure: modeled, built, and handed over with documentation, so it keeps working after launch day.',
            acc: 'violet',
            icon: ICON_WEBSITE,
          },
          {
            href: '/en/services/ui-ux-design/',
            text: 'UI/UX design',
            desc: 'Interfaces decided by user tasks and evidence, delivered as a system developers can actually build from.',
            acc: 'bright',
            icon: ICON_UIUX,
          },
          {
            href: '/en/services/business-model/',
            text: 'Business model design',
            desc: 'A model you can test: assumptions, revenue logic, and kill/continue criteria, not just a convincing pitch deck.',
            acc: 'warm',
            icon: ICON_BUSINESS,
          },
        ],
      },
      {
        heading: 'Security, content and docs',
        items: [
          {
            href: '/en/services/penetration-testing/',
            text: 'Penetration testing',
            desc: 'A manual, scoped test with a CVSS-scored report and a retest: proof of what was tested, and what was not.',
            acc: 'live',
            icon: ICON_PENTEST,
          },
          {
            href: '/en/services/marketing-content/',
            text: 'Marketing and content',
            desc: 'Video, text, and SEO built from the same structure as the product, so content explains the work instead of decorating it.',
            acc: 'blend',
            icon: ICON_MARKETING,
          },
          {
            href: '/en/services/documentation/',
            text: 'Documentation',
            desc: 'Documents the next maintainer can use, with a named audience, format, and update rule.',
            acc: 'mauve',
            icon: ICON_DOCS,
          },
        ],
      },
    ],
    allLabel: 'All services',
    toolsHeading: 'Free tools',
    tools: [
      {
        href: '/en/tools/estimator/',
        text: 'Project estimator',
        desc: 'A few questions about your project, and a printable scoped brief with an S, M or L effort band and the reason for it. It gives no price and no delivery date.',
        acc: 'violet',
        icon: ICON_ESTIMATOR,
      },
      {
        href: '/en/tools/security-check/',
        text: 'Security self-check',
        desc: 'Twelve plain questions about your security habits, with a transparent score and next actions in order. It does not test your system and does not replace a penetration test.',
        acc: 'live',
        icon: ICON_SECURITY,
      },
    ],
    bandLabel: 'Open the project estimator',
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
