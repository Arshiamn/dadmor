/* Search index for the Liquid Glass site search (components/SiteSearch).
   Built entirely from the site's own data — the articles index, the
   header's service nav and the pages manifest — in the visitor's
   current language, so it can never drift from the published content.
   Items are plain data here; SiteSearch attaches each layer's icon. */

import { ARTICLES_INDEX } from '../data/articlesIndex'
import { PAGES_META, SERVICES_NAV, pagePath, type Lang } from './site'

export interface SearchItem {
  /** The URL the result navigates to (also its identity in the layer). */
  value: string
  label: string
  description?: string
  keywords?: string[]
}

export interface SearchLayerData {
  value: 'articles' | 'services' | 'pages'
  label: string
  items: SearchItem[]
}

const LAYER_LABELS: Record<Lang, Record<SearchLayerData['value'], string>> = {
  fa: { articles: 'مقالات', services: 'خدمت ها', pages: 'صفحه ها و ابزارها' },
  en: { articles: 'Articles', services: 'Services', pages: 'Pages & tools' },
}

/** Page titles are SEO strings ending in " | dadmor" / " | دادمور". */
function cleanTitle(title: string): string {
  return title.replace(/\s*\|\s*(dadmor|دادمور)\s*$/i, '').trim()
}

/* Extra words typing should match for the two tools, which visitors
   look for by purpose rather than by their page titles. */
const PAGE_KEYWORDS: Record<string, Record<Lang, string[]>> = {
  '/tools/estimator/': {
    fa: ['برآورد', 'قیمت', 'هزینه', 'ابزار', 'پروژه', 'Brief'],
    en: ['estimate', 'price', 'cost', 'quote', 'brief', 'tool'],
  },
  '/tools/security-check/': {
    fa: ['امنیت', 'خودارزیابی', 'ابزار', 'چک', 'تست نفوذ'],
    en: ['security', 'self-check', 'check', 'tool', 'test'],
  },
}

export function searchLayers(lang: Lang): SearchLayerData[] {
  const labels = LAYER_LABELS[lang]

  const articles: SearchItem[] = ARTICLES_INDEX[lang].articles.map((a) => ({
    value: a.href,
    label: a.title,
    description: a.excerpt,
    keywords: [a.category],
  }))

  /* Cleaned page titles by route: the services' one-line descriptions
     and the pages layer's labels both come from here. */
  const titleByRoute = new Map<string, string>()
  for (const p of PAGES_META) {
    if (p.lang === lang) titleByRoute.set(pagePath(p.path), cleanTitle(p.title))
  }

  const services: SearchItem[] = SERVICES_NAV[lang].map((s) => ({
    value: s.href,
    label: s.text,
    description: titleByRoute.get(s.href),
    keywords: [lang === 'fa' ? 'خدمات' : 'services'],
  }))
  const serviceRoutes = new Set(services.map((s) => s.value))

  const pages: SearchItem[] = []
  for (const p of PAGES_META) {
    if (p.lang !== lang || p.path === '404.html') continue
    const route = pagePath(p.path)
    /* Article details live in the articles layer; the six services in
       the services layer. Everything else — home, articles index,
       process, work, about, FAQ, contact, privacy, the two tools —
       is listed here once. */
    if (/\/articles\/[^/]+\/$/.test(route)) continue
    if (serviceRoutes.has(route)) continue
    const keywords = PAGE_KEYWORDS[route.replace(/^\/en/, '')]?.[lang]
    pages.push({ value: route, label: titleByRoute.get(route) ?? route, keywords })
  }

  return [
    { value: 'articles', label: labels.articles, items: articles },
    { value: 'services', label: labels.services, items: services },
    { value: 'pages', label: labels.pages, items: pages },
  ]
}
