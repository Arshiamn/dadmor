#!/usr/bin/env node
/* Prerender site and published CMS routes to static HTML for deployment.
   Run AFTER `npm run build` (client) and `npm run build:ssr` (server bundle).
   Each route gets its own index.html with the right lang/dir, title, meta
   description, canonical, hreflang, OG tags and JSON-LD, so the site works
   with JS disabled; published CMS pages receive the same SEO metadata. */
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const ROOT = join(__dirname, '..')
const DIST = join(ROOT, 'dist')
const PAGES_DIR = join(ROOT, 'src/data/pages')
const CMS_DIR = join(ROOT, 'src/data/articles-cms')
const CMS_INDEX = join(ROOT, 'src/data/articles-cms-index.json')

const { render } = await import(join(ROOT, 'dist-server/entry-server.js'))
const site = JSON.parse(readFileSync(join(ROOT, 'src/data/site.json'), 'utf-8'))
const articleIndex = existsSync(CMS_INDEX) ? JSON.parse(readFileSync(CMS_INDEX, 'utf-8')) : { states: {} }
const managedSlugs = articleIndex.states || {}

const staticPages = site.pages.filter((page) => {
  const slug = String(page.path || '').match(/^(?:en\/)?articles\/([^/]+)\/index\.html$/)?.[1]
  return !slug || !managedSlugs[slug]
})
const cmsPages = existsSync(CMS_DIR)
  ? readdirSync(CMS_DIR).filter((file) => file.endsWith('.json')).sort().map((file) => {
      const data = JSON.parse(readFileSync(join(CMS_DIR, file), 'utf-8'))
      return { path: data.path, lang: data.lang, title: data.title, cms: true }
    })
  : []
const pages = [...staticPages, ...cmsPages]

function pagePath(rel) {
  if (rel === 'index.html') return '/'
  if (rel === '404.html') return '/404.html'
  return '/' + rel.replace(/\/index\.html$/, '/').replace(/\.html$/, '/')
}

const template = readFileSync(join(DIST, 'index.html'), 'utf-8')

/* Modulepreload map (performance, 2026-12-03): page components and
   page data are per-route chunks now, discovered by the client only
   after the main bundle executes, on a slow link that serial chain
   cost more than the bytes themselves (measured: the second wave
   landed ~2.3s after the bundle on the throttled lab profile). The
   Vite manifest names each route's chunks, so the prerenderer can
   preload them in the page's own head and they download in parallel
   with the bundle. The mapping mirrors the router's route families
   (App.tsx / main.tsx). */
const manifest = JSON.parse(readFileSync(join(DIST, '.vite/manifest.json'), 'utf-8'))
function chunkFiles(key, seen = new Set()) {
  const entry = manifest[key]
  if (!entry || seen.has(key)) return []
  seen.add(key)
  const files = [entry.file]
  for (const imp of entry.imports ?? []) files.push(...chunkFiles(imp, seen))
  return files
}
function preloadsFor(route, jsonFile, isCms = false) {
  const kindKey =
    route === '/' || route === '/en/'
      ? 'src/pages/Home.tsx'
      : route.endsWith('/tools/estimator/') || route.endsWith('/tools/security-check/') || route === '/services/' || route === '/en/services/'
        ? 'src/pages/ToolPage.tsx'
        : 'src/pages/Page.tsx'
  const dataKey = `${isCms ? 'src/data/articles-cms' : 'src/data/pages'}/${jsonFile}`
  const files = new Set([...chunkFiles(kindKey), ...chunkFiles(dataKey)])
  /* LCP (2026-12-20): pages are prerendered, so no JS chunk is
     needed for first paint. Default modulepreload priority competes
     with the render-blocking CSS and hero fonts for bandwidth on
     slow links and delays the LCP text paint (homepage mobile LCP
     4.5s). Low priority keeps the parallel download for hydration
     while CSS and fonts win the pipe first. No visual change. */
  return [...files]
    .map((f) => `<link rel="modulepreload" fetchpriority="low" href="/${f}" />`)
    .join('\n    ')
}

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}


/* Hreflang codes match the og:locale values already on every page
   (fa_IR / en_US). Page data stores short fa/en keys; emitting the
   region form everywhere keeps HTML, sitemap and og:locale consistent
   and reciprocal. */
const HREFLANG_CODE = { fa: 'fa-IR', en: 'en-US', 'x-default': 'x-default' }
function hreflangTags(map) {
  const seen = new Set()
  const out = []
  for (const [hl, href] of Object.entries(map || {})) {
    const code = HREFLANG_CODE[hl] || hl
    if (seen.has(code)) continue
    seen.add(code)
    out.push([code, href])
  }
  return out
}

const SECTION_NAME = {
  fa: { articles: 'مقاله ها', services: 'خدمات', work: 'نمونه کارها', tools: 'ابزارها', about: 'درباره ما', contact: 'تماس', process: 'فرایند', privacy: 'حریم خصوصی', faq: 'پرسش های متداول' },
  en: { articles: 'Articles', services: 'Services', work: 'Work', tools: 'Tools', about: 'About', contact: 'Contact', process: 'Process', privacy: 'Privacy', faq: 'FAQ' },
}
function structuredData(page, route) {
  /* Page data sometimes nests the whole graph as one array entry.
     Flatten it: each entity gets its own JSON-LD block. */
  const items = []
  for (const j of page.jsonld || []) {
    if (Array.isArray(j)) items.push(...j)
    else if (j) items.push(j)
  }
  for (const j of items) {
    const types = Array.isArray(j['@type']) ? j['@type'] : [j['@type']]
    if ((types.includes('ProfessionalService') || types.includes('LocalBusiness')) && !j.address) {
      /* City level only, no invented street address. */
      j.address = { '@type': 'PostalAddress', addressLocality: 'Tehran', addressCountry: 'IR' }
    }
  }
  const hasBreadcrumb = items.some((j) => j['@type'] === 'BreadcrumbList')
  if (!hasBreadcrumb && route !== '/' && route !== '/en/' && route !== '/404.html') {
    const lang = page.lang === 'en' ? 'en' : 'fa'
    const home = lang === 'en' ? 'https://dadmor.com/en/' : 'https://dadmor.com/'
    const parts = route.replace(/^\/(en\/)?/, '').replace(/\/$/, '').split('/').filter(Boolean)
    const crumbs = [{ '@type': 'ListItem', position: 1, name: lang === 'en' ? 'Home' : 'خانه', item: home }]
    if (parts.length > 1 && SECTION_NAME[lang][parts[0]]) {
      crumbs.push({
        '@type': 'ListItem',
        position: 2,
        name: SECTION_NAME[lang][parts[0]],
        item: `${home}${parts[0]}/`,
      })
    }
    crumbs.push({
      '@type': 'ListItem',
      position: crumbs.length + 1,
      name: String(page.title || '').replace(/\s*\|\s*dadmor\s*$/i, ''),
      item: page.canonical || `https://dadmor.com${route}`,
    })
    items.push({ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: crumbs })
  }
  return items
}

function headFor(page, route) {
  const lang = page.lang
  const dir = lang === 'fa' ? 'rtl' : 'ltr'
  const title = esc(page.title)
  const desc = esc(page.description)
  const canon = esc(page.canonical || `https://dadmor.com${route}`)
  const hreflang = hreflangTags(page.hreflang)
    .map(([hl, href]) => `<link rel="alternate" hreflang="${hl}" href="${esc(href)}" />`)
    .join('\n    ')
  const og = Object.entries(page.og || {})
    .map(([k, v]) => `<meta property="og:${esc(k)}" content="${esc(v)}" />`)
    .join('\n    ')
  const twitterLines = [
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${desc}" />`,
  ]
  if (page.og && page.og.image) {
    twitterLines.push(`<meta name="twitter:image" content="${esc(page.og.image)}" />`)
  }
  const twitter = twitterLines.join('\n    ')
  const jsonld = structuredData(page, route)
    .map((j) => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, '\\u003c')}</script>`)
    .join('\n    ')
  const subject = esc(String(page.title||'').replace(/\s*\|\s*dadmor\s*$/i,''))
  const extra = [
    `<meta name="DC.title" content="${title}" />`,
    `<meta name="DC.subject" content="${subject}" />`,
    `<meta name="DC.keywords" content="${subject}, dadmor, دادمور" />`,
    `<meta name="DC.description" content="${desc}" />`,
    `<meta name="DC.language" content="${lang === 'fa' ? 'fa-IR' : 'en-US'}" />`,
    '<meta name="author" content="dadmor" />',
    '<meta name="publisher" content="dadmor" />',
    '<meta name="DC.creator" content="dadmor" />',
    '<meta name="DC.publisher" content="dadmor" />',
    `<meta property="fb:title" content="${title}" />`,
    `<meta property="fb:description" content="${desc}" />`,
    `<meta property="fb:site_name" content="dadmor" />`,
    ...(page.og && page.og.image ? [`<meta property="fb:image" content="${esc(page.og.image)}" />`] : []),
    '<meta name="geo.region" content="IR-07" />',
    '<meta name="geo.placename" content="Tehran" />',
    '<meta name="geo.position" content="35.6892;51.3890" />',
    '<meta name="ICBM" content="35.6892, 51.3890" />',
  ].join('\n    ')
  return { lang, dir, title, desc, canon, hreflang, og, twitter, jsonld, extra }
}

let count = 0
const failures = []
const sitemapEntries = []
for (const p of pages) {
  const route = pagePath(p.path)
  const jsonFile = p.path.replace(/\//g, '__').replace('.html', '.json')
  const dataRoot = p.cms ? CMS_DIR : PAGES_DIR
  const jsonPath = join(dataRoot, jsonFile)
  const data = JSON.parse(readFileSync(jsonPath, 'utf-8'))
  if (route !== '/404.html' && !data.noindex) {
    const articleSchema = (data.jsonld || []).find((item) => item?.['@type'] === 'Article')
    // Articles keep their JSON-LD dates; every other sitemap entry falls
    // back to the page JSON file's modification time, YYYY-MM-DD like the
    // articles. Caveat: mtime resets on a fresh checkout, so lastmod reads
    // as the checkout date until the file is next edited.
    const lastmod =
      articleSchema?.dateModified ||
      articleSchema?.datePublished ||
      statSync(jsonPath).mtime.toISOString().slice(0, 10)
    sitemapEntries.push({ loc: data.canonical || `https://dadmor.com${route}`, lastmod, hreflang: data.hreflang || {} })
  }
  const head = headFor(data, route)
  let html
  try {
    html = render(route === '/404.html' ? '/__not-found__' : route)
  } catch (e) {
    failures.push([route, String(e)])
    continue
  }
  let out = template
  // Font preloads are language-conditional: index.html carries both
  // languages' text + display faces (Vazirmatn / Inter, Lalezar
  // Arabic / Latin), and each page keeps only its own language's
  // pair, an FA page never renders the Latin faces nor an EN page
  // the Arabic ones, so the other language's preloads would only
  // compete with real content.
  const dropFonts =
    head.lang === 'fa' ? ['inter-latin-var', 'lalezar-latin'] : ['vazirmatn-arabic-var', 'lalezar-arabic']
  for (const f of dropFonts) {
    out = out.replace(new RegExp(` *<link rel="preload"[^>]*href="/fonts/${f}\\.woff2"[^>]*>\\n?`), '')
  }
  out = out.replace('<html lang="fa" dir="rtl" data-theme="dark">', `<html lang="${head.lang}" dir="${head.dir}" data-theme="dark">`)
  /* Template guard: dist/index.html is overwritten with the prerendered
     homepage, so a prerender rerun without a fresh Vite build would
     otherwise carry the homepage canonical, hreflang, OG, Twitter and
     JSON-LD into every page (duplicate hreflang/canonical) and keep
     the homepage title. Strip any previously injected head tags and
     replace the title by pattern, not by exact string. */
  out = out
    .replace(/\s*<link rel="canonical"[^>]*>/g, '')
    .replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '')
    .replace(/\s*<meta property="og:[^"]*"[^>]*>/g, '')
    .replace(/\s*<meta name="twitter:[^"]*"[^>]*>/g, '')
    .replace(/\s*<meta name="robots"[^>]*>/g, '')
    .replace(/\s*<meta name="keywords"[^>]*>/g, '')
    .replace(/\s*<meta name="(?:DC\.|geo\.|ICBM|author|publisher)[^"]*"[^>]*>/g, '')
    .replace(/\s*<meta property="fb:[^"]*"[^>]*>/g, '')
    .replace(/\s*<meta http-equiv="refresh"[^>]*>/g, '')
    .replace(/\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
  out = out.replace(/<title>[^<]*<\/title>/, `<title>${head.title}</title>`)
  out = out.replace(
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${head.desc}" />`,
  )
  const preloads = preloadsFor(route, jsonFile, Boolean(p.cms))
  if (route === '/404.html') {
    // The 404 page gets no canonical and no social tags, just noindex.
    out = out.replace('</head>', `    <meta name="robots" content="noindex, follow" />\n    ${head.extra}\n    ${preloads}\n  </head>`)
  } else {
    // Pages flagged "noindex" in their data keep their canonical/social
    // tags but tell crawlers to stay out.
    const robots = data.noindex
      ? '    <meta name="robots" content="noindex, follow" />\n'
      : '    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />\n'
    // Redirect pages (data.redirect): a repo-level redirect, not a 301,
    // the prerenderer emits a meta refresh to the target, with the
    // canonical already pointing at it (see headFor). A server-level 301
    // in nginx is the proper fix when server access is available.
    const refresh = data.redirect
      ? `    <meta http-equiv="refresh" content="0; url=${esc(data.redirect)}" />\n`
      : ''
    out = out.replace(
      '</head>',
      `${robots}${refresh}    <link rel="canonical" href="${head.canon}" />\n    ${head.hreflang}\n    ${head.og}\n    ${head.twitter}\n    ${head.extra}\n    ${head.jsonld}\n    ${preloads}\n  </head>`,
    )
  }
  out = out.replace('<div id="root"></div>', `<div id="root">${html}</div>`)
  const dest = route === '/404.html' ? join(DIST, '404.html') : join(DIST, route, 'index.html')
  mkdirSync(dirname(dest), { recursive: true })
  writeFileSync(dest, out, 'utf-8')
  count++
}
console.log(`prerendered ${count} pages`)
if (failures.length > 0) {
  console.log('FAILURES:')
  for (const [r, e] of failures) console.log(' ', r, e.slice(0, 300))
  process.exit(1)
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error('dist/index.html missing after prerender')
  process.exit(1)
}
const xmlEscape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[char])
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${sitemapEntries.map(({ loc, lastmod, hreflang }) => {
  const alternates = hreflangTags(hreflang)
    .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${xmlEscape(lang)}" href="${xmlEscape(href)}" />`)
    .join('\n')
  const modified = lastmod ? `\n    <lastmod>${xmlEscape(lastmod)}</lastmod>` : ''
  return `  <url>\n    <loc>${xmlEscape(loc)}</loc>${modified}${alternates ? `\n${alternates}` : ''}\n  </url>`
}).join('\n')}
</urlset>
`
writeFileSync(join(DIST, 'sitemap.xml'), sitemap, 'utf-8')
console.log(`generated sitemap.xml with ${sitemapEntries.length} indexable routes`)
