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
