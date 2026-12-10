#!/usr/bin/env node
/*
 * Materialize the private article store used by the admin service into
 * generated, git-ignored Vite inputs. The store remains outside the
 * repository on the VPS, so normal content editing never needs Git.
 */
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(process.env.DM_SITE_SOURCE_DIR || process.cwd())
const STORE = path.resolve(
  process.env.DM_ARTICLES_DIR ||
    (process.env.DM_DATA_DIR ? path.join(process.env.DM_DATA_DIR, 'articles') : path.join(ROOT, '.admin-articles')),
)
const GENERATED = path.join(ROOT, 'src/data/articles-cms')
const INDEX_FILE = path.join(ROOT, 'src/data/articles-cms-index.json')
const PUBLIC_COVERS = path.join(ROOT, 'public/covers')
const ORIGIN = 'https://dadmor.com'
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value)
const asText = (value) => String(value ?? '').trim()
const tagsOf = (value) => (Array.isArray(value) ? value : []).map(asText).filter(Boolean).slice(0, 20)
const today = () => new Date().toISOString().slice(0, 10)

function readTime(bodyHtml, lang) {
  const text = String(bodyHtml ?? '').replace(/<[^>]*>/g, ' ').replace(/&(?:nbsp|amp|lt|gt|quot);/g, ' ')
  const count = text.trim().split(/\s+/u).filter(Boolean).length
  const minutes = Math.max(1, Math.ceil(count / (lang === 'fa' ? 180 : 200)))
  return lang === 'fa' ? `${minutes} دقیقه خواندن` : `${minutes} min read`
}

function displayDate(value, lang) {
  const date = new Date(`${value || today()}T12:00:00Z`)
  try {
    return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
  } catch {
    return value || today()
  }
}

function buildPage(article, lang) {
  const content = article[lang]
  const slug = article.slug
  const prefix = lang === 'en' ? '/en' : ''
  const route = `${prefix}/articles/${slug}/`
  const canonical = `${ORIGIN}${route}`
  const title = asText(content.title)
  const description = asText(content.metaDescription)
  const category = asText(article.category?.[lang])
  const tags = tagsOf(article.tags?.[lang])
  const coverPath = asText(article.cover?.path)
  const coverAlt = asText(article.cover?.alt?.[lang]) || title
  const publishedAt = asText(article.publishedAt).slice(0, 10) || today()
  const modifiedAt = asText(article.updatedAt).slice(0, 10) || publishedAt
  const image = coverPath ? `${ORIGIN}${coverPath}` : ''
  const otherRoute = `${lang === 'en' ? '' : '/en'}/articles/${slug}/`
  const faRoute = `${ORIGIN}/articles/${slug}/`
  const enRoute = `${ORIGIN}/en/articles/${slug}/`
  const homeLabel = lang === 'fa' ? 'خانه' : 'Home'
  const articlesLabel = lang === 'fa' ? 'مقاله ها' : 'Articles'
  const bodyHtml = String(content.bodyHtml ?? '')
  const wordCount = bodyHtml.replace(/<[^>]*>/g, ' ').trim().split(/\s+/u).filter(Boolean).length
  const read = readTime(bodyHtml, lang)
  const articleTitle = title.endsWith('| dadmor') ? title : `${title} | dadmor`
  const breadcrumb = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: homeLabel, item: `${ORIGIN}${lang === 'en' ? '/en/' : '/'}` },
      { '@type': 'ListItem', position: 2, name: articlesLabel, item: `${ORIGIN}${prefix}/articles/` },
      { '@type': 'ListItem', position: 3, name: title, item: canonical },
    ],
  }
  const articleSchema = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    image: image ? [image] : [],
    description,
    author: { '@type': 'Organization', name: 'dadmor', url: `${ORIGIN}/` },
    publisher: {
      '@type': 'Organization',
      name: 'dadmor',
      logo: { '@type': 'ImageObject', url: `${ORIGIN}/img/dadmor-halftone-logo.svg` },
    },
    datePublished: publishedAt,
    dateModified: modifiedAt,
    inLanguage: lang === 'fa' ? 'fa-IR' : 'en-US',
    mainEntityOfPage: canonical,
  }
  const relatedPath = `${prefix}/articles/`
  const tagsMarkup = tags.length
    ? `<p class="art-admin-tags">${tags.map((tag) => `<span>${esc(tag)}</span>`).join('')}</p>`
    : ''
  const coverMarkup = coverPath
    ? `<figure class="art-cover"><img src="${esc(coverPath)}" alt="${esc(coverAlt)}" width="1200" height="800" fetchpriority="high"></figure>`
    : ''

  return {
    path: `${route.slice(1)}index.html`,
    lang,
    title: articleTitle,
    description,
    canonical,
    hreflang: { fa: faRoute, en: enRoute, 'x-default': faRoute },
    og: {
      site_name: 'dadmor',
      type: 'article',
      title: articleTitle,
      description,
      url: canonical,
      ...(image ? { image, 'image:width': '1200', 'image:height': '800' } : {}),
      locale: lang === 'fa' ? 'fa_IR' : 'en_US',
      'locale:alternate': lang === 'fa' ? 'en_US' : 'fa_IR',
    },
    jsonld: [articleSchema, breadcrumb],
    hero: null,
    blocks: [
      {
        t: 'raw',
        html: `<nav class="breadcrumb container" aria-label="${lang === 'fa' ? 'مسیر صفحه' : 'Breadcrumb'}"><ol><li><a href="${lang === 'fa' ? '/' : '/en/'}">${homeLabel}</a></li><li><a href="${relatedPath}">${articlesLabel}</a></li><li aria-current="page">${esc(title)}</li></ol></nav>`,
      },
      {
        t: 'group',
        class: 'page-head container art-head',
        blocks: [
          { t: 'raw', html: `<p class="art-cat">${esc(category)}</p>` },
          { t: 'raw', html: `<h1>${esc(title)}</h1>` },
          { t: 'raw', html: `<p class="art-hook">${esc(description)}</p>` },
          {
            t: 'raw',
            html: `<p class="art-meta-row"><span>${displayDate(publishedAt, lang)}</span><span aria-hidden="true">·</span><span>${read}</span><span aria-hidden="true">·</span><span>${lang === 'fa' ? 'تیم دادمور' : 'The dadmor team'}</span></p>${tagsMarkup}`,
          },
        ],
      },
      ...(coverMarkup ? [{ t: 'group', class: 'container', blocks: [{ t: 'raw', html: coverMarkup }] }] : []),
      {
        t: 'group',
        class: 'container art-admin-content',
        blocks: [{ t: 'raw', html: `<div class="art-admin-body">${bodyHtml}</div>` }],
      },
    ],
    _admin: { slug, status: 'published', publishedAt, modifiedAt, wordCount },
  }
}

async function readRecords() {
  try {
    const names = await fs.readdir(STORE)
    const records = []
    for (const name of names.filter((entry) => /^[a-z0-9-]+\.json$/i.test(entry))) {
      try {
        const record = JSON.parse(await fs.readFile(path.join(STORE, name), 'utf8'))
        if (isRecord(record) && typeof record.id === 'string' && typeof record.slug === 'string') records.push(record)
      } catch {
        throw new Error(`Invalid article store file: ${name}`)
      }
    }
    return records
  } catch (error) {
    if (error?.code === 'ENOENT') return []
    throw error
  }
}

async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, `${JSON.stringify(value, null, 2)}\n`, 'utf8')
}

async function main() {
  const records = await readRecords()
  await fs.rm(GENERATED, { recursive: true, force: true })
  await fs.mkdir(GENERATED, { recursive: true })
  await fs.mkdir(PUBLIC_COVERS, { recursive: true })

  const states = {}
  const cards = { fa: [], en: [] }
  const usedCovers = new Set()
  const seenSlugs = new Set()

  for (const article of records) {
    const slug = asText(article.slug)
    if (!SLUG_RE.test(slug)) throw new Error(`Invalid slug in article store: ${slug || '(empty)'}`)
    if (seenSlugs.has(slug)) throw new Error(`Duplicate slug in article store: ${slug}`)
    seenSlugs.add(slug)
    const status = ['draft', 'published', 'deleted'].includes(article.status) ? article.status : 'draft'
    for (const oldSlug of Array.isArray(article.previousSlugs) ? article.previousSlugs : []) {
      if (SLUG_RE.test(oldSlug) && oldSlug !== slug) states[oldSlug] = 'deleted'
    }
    states[slug] = status
    if (status !== 'published') continue

    for (const lang of ['fa', 'en']) {
      const content = article[lang]
      if (!isRecord(content) || !asText(content.title) || !asText(content.metaDescription) || !asText(content.bodyHtml)) {
        throw new Error(`Published article ${slug} is missing ${lang} title, meta description, or body`)
      }
    }

    const coverFile = asText(article.cover?.file)
    const coverPath = asText(article.cover?.path)
    if (coverFile && /^cms-[a-z0-9-]+\.jpg$/i.test(coverFile) && coverPath === `/covers/${coverFile}`) {
      const source = path.join(STORE, 'covers', coverFile)
      try {
        await fs.access(source)
        await fs.copyFile(source, path.join(PUBLIC_COVERS, coverFile))
        await fs.chmod(path.join(PUBLIC_COVERS, coverFile), 0o644)
        usedCovers.add(coverFile)
      } catch (error) {
        if (error?.code === 'ENOENT') throw new Error(`Published article ${slug} references a missing cover file.`)
        throw error
      }
    }

    for (const lang of ['fa', 'en']) {
      const page = buildPage(article, lang)
      const fileName = page.path.replace(/\//g, '__').replace(/\.html$/, '.json')
      delete page._admin
      await writeJson(path.join(GENERATED, fileName), page)
      const content = article[lang]
      const read = readTime(content.bodyHtml, lang)
      cards[lang].push({
        href: `/${page.path.replace(/index\.html$/, '')}`,
        cover: asText(article.cover?.path) || '',
        alt: asText(article.cover?.alt?.[lang]) || asText(content.title),
        category: asText(article.category?.[lang]),
        title: asText(content.title),
        excerpt: asText(content.metaDescription),
        date: displayDate(article.publishedAt, lang),
        read,
        tags: tagsOf(article.tags?.[lang]),
        publishedAt: asText(article.publishedAt).slice(0, 10),
      })
    }
  }

  for (const lang of ['fa', 'en']) {
    cards[lang].sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)) || a.title.localeCompare(b.title))
  }

  const index = { states, articles: cards }
  await writeJson(INDEX_FILE, index)

  for (const name of await fs.readdir(PUBLIC_COVERS)) {
    if (/^cms-[a-z0-9-]+\.jpg$/i.test(name) && !usedCovers.has(name)) {
      await fs.rm(path.join(PUBLIC_COVERS, name), { force: true })
    }
  }

  console.log(`Admin articles materialized: ${records.length} records, ${cards.fa.length} published bilingual articles`)
}

main().catch((error) => {
  console.error(`Could not materialize admin articles: ${error.message}`)
  process.exit(1)
})
