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
// Drafts apply only in explicit admin mode (?admin in the URL, or the
// dadmor-admin-enabled flag): without this gate, a leftover local draft
// silently replaces the published page on every normal visit.
function applyDraft(data: PageData): void {
  if (typeof window === 'undefined') return
  try {
    const adminMode =
      new URLSearchParams(window.location.search).has('admin') ||
      localStorage.getItem('dadmor-admin-enabled') === '1'
    if (!adminMode) return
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

/** The eight services, for the header submenu (owner order 2026-12-03:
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
    { text: 'ساخت اپلیکیشن و نرم‌افزار', href: '/services/app-development/' },
    { text: 'ایجنت هوشمند و هوشمندسازی کسب‌وکار', href: '/services/ai-agent/' },
  ],
  en: [
    { text: 'Website building', href: '/en/services/website-building/' },
    { text: 'UI/UX design', href: '/en/services/ui-ux-design/' },
    { text: 'Business model design', href: '/en/services/business-model/' },
    { text: 'Documentation', href: '/en/services/documentation/' },
    { text: 'Penetration testing', href: '/en/services/penetration-testing/' },
    { text: 'Marketing and content', href: '/en/services/marketing-content/' },
    { text: 'App and software development', href: '/en/services/app-development/' },
    { text: 'AI agents and business automation', href: '/en/services/ai-agent/' },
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
  '<rect x=\"4\" y=\"4\" width=\"16\" height=\"16\" rx=\"2\"/><path d=\"M4 8.5h16\"/><circle cx=\"7\" cy=\"6.25\" r=\"0.8\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10\" cy=\"6.25\" r=\"0.8\" fill=\"currentColor\" stroke=\"none\"/><rect x=\"7\" y=\"11.5\" width=\"4\" height=\"6\" rx=\"0.8\"/><path d=\"M13.8 12.5h3.7M13.8 15h3.7M13.8 17.5h2.2\"/><circle data-mark-accent cx=\"17.2\" cy=\"6.25\" r=\"1\"/>',
)
const ICON_UIUX = SVC_ICON(
  '<path d=\"M3 12c2.6-4 5.7-6 9-6s6.4 2 9 6c-2.6 4-5.7 6-9 6s-6.4-2-9-6z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/><circle data-mark-accent cx=\"12\" cy=\"12\" r=\"0.95\"/>',
)
const ICON_BUSINESS = SVC_ICON(
  '<path d=\"M4.5 19.5h15.5\"/><path d=\"M6.5 15.8l3.8-4 3.3 1.8 4.2-6.4\"/><path d=\"M15 7.2h2.8v2.8\"/><circle cx=\"6.5\" cy=\"15.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10.3\" cy=\"11.8\" r=\"1.15\" fill=\"currentColor\" stroke=\"none\"/><circle data-mark-accent cx=\"13.6\" cy=\"13.6\" r=\"1.3\"/>',
)
const ICON_DOCS = SVC_ICON(
  '<path d=\"M7.5 3.5h6l5 5v10.5a1.5 1.5 0 0 1-1.5 1.5H7.5A1.5 1.5 0 0 1 6 19V5a1.5 1.5 0 0 1 1.5-1.5z\"/><path d=\"M13.5 3.5v5h5\"/><path d=\"M9 12.2h5.2M9 15.2h4\"/><path d=\"M9 17.6l1.6 1.6 2.8-2.9\"/><circle data-mark-accent cx=\"16.3\" cy=\"12.2\" r=\"0.85\"/>',
)
const ICON_PENTEST = SVC_ICON(
  '<path d=\"M12 3.2l6.8 2.7v5.3c0 4.6-2.8 7.9-6.8 9.6-4-1.7-6.8-5-6.8-9.6V5.9z\"/><path d=\"M9.3 11V9.4a2.7 2.7 0 0 1 5.4 0V11\"/><rect x=\"8\" y=\"11\" width=\"8\" height=\"5.8\" rx=\"1.2\"/><circle data-mark-accent cx=\"12\" cy=\"13.9\" r=\"0.95\"/>',
)
const ICON_MARKETING = SVC_ICON(
  '<path d=\"M5.5 5.5h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-5.6l-3.4 3.4v-3.4a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z\"/><path d=\"M9.3 8l4.2 2.5-4.2 2.5z\"/><path d=\"M19.1 7.6l1.7-1.7M19.9 10.5h2.3M19.1 13.4l1.7 1.7\"/><circle data-mark-accent cx=\"6.3\" cy=\"8.1\" r=\"0.75\"/>',
)
const ICON_APP = SVC_ICON(
  '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/><circle data-mark-accent cx="12" cy="12" r="1"/>',
)
const ICON_AGENT = SVC_ICON(
  '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2.1 2.1m9.8 9.8L19 19m0-14-2.1 2.1M7.1 16.9 5 19"/><circle data-mark-accent cx="12" cy="12" r="1"/>',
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
      { href: '/services/app-development/', text: 'ساخت اپلیکیشن و نرم‌افزار', desc: 'سفارش در پیام‌رسان، موجودی در اکسل و نوبت روی کاغذ؛ همین پراکندگی است که خطا می‌سازد. ما وب‌اپ و نرم‌افزاری می‌سازیم که روی گوشی مثل اپلیکیشن کار می‌کند و قیمت و خروجی‌اش پیش از شروع در Scope کتبی معلوم است.', icon: ICON_APP },
      { href: '/services/ai-agent/', text: 'ایجنت هوشمند و هوشمندسازی کسب‌وکار', desc: '«قیمت چنده؟» روزی چند بار در دایرکت پرسیده می‌شود و هر جوابش وقت شما را می‌گیرد. ایجنت هوشمند همان سؤال‌های تکراری را روی کانال‌های خودتان جواب می‌دهد، سفارش را پیگیری می‌کند و رزرو را جلو می‌برد؛ و در Scope کتبی معلوم است چه کار می‌کند و چه کار نمی‌کند.', icon: ICON_AGENT },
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
      { href: '/en/services/app-development/', text: 'App and software development', desc: 'Orders in a chat app, stock in a spreadsheet, bookings in a notebook. That scatter is where mistakes come from. We build web apps and software that run on the phone like an app, with price and deliverables settled in a written Scope before work starts.', icon: ICON_APP },
      { href: '/en/services/ai-agent/', text: 'AI agents and business automation', desc: '"How much is it?" lands in your DMs several times a day, and every answer costs you time. An AI agent answers those repetitive questions on your own channels, tracks orders and moves bookings forward, with a written Scope that says what it does and what it does not do.', icon: ICON_AGENT },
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
