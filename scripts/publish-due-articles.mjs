#!/usr/bin/env node
/*
 * Publish due articles from the inert article bank (article-bank/).
 *
 * For each queued entry whose publishDate is today (Asia/Tehran) or
 * earlier: copies fa.json/en.json into src/data/pages/, covers/*.b64
 * into assets-b64/public/covers/, registers both pages in
 * src/data/site.json, puts both cards at the top of
 * src/data/articlesIndex.ts, rewrites JSON-LD and card dates to the
 * publish date, and marks the queue entry published. Idempotent:
 * already-registered pages and cards are not duplicated.
 *
 * Usage: node scripts/publish-due-articles.mjs [--dry-run] [--date YYYY-MM-DD] [--root DIR]
 * Writes published=true|false and slugs=<csv> to $GITHUB_OUTPUT when set.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const argValue = (name) => {
  const i = args.indexOf(name)
  return i >= 0 ? args[i + 1] : undefined
}
const ROOT = path.resolve(argValue('--root') || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'))
const todayTehran = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date())
const today = argValue('--date') || todayTehran
if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error(`bad --date: ${today}`)

const BANK = path.join(ROOT, 'article-bank')
const QUEUE_FILE = path.join(BANK, 'queue.json')
const SITE_FILE = path.join(ROOT, 'src/data/site.json')
const INDEX_FILE = path.join(ROOT, 'src/data/articlesIndex.ts')
const PAGES_DIR = path.join(ROOT, 'src/data/pages')
const COVERS_DIR = path.join(ROOT, 'assets-b64/public/covers')
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf-8'))
const writeJson = (file, data) => fs.writeFileSync(file, `${JSON.stringify(data, null, 1)}\n`, 'utf-8')

function displayDate(iso, lang) {
  const date = new Date(`${iso}T12:00:00Z`)
  return new Intl.DateTimeFormat(lang === 'fa' ? 'fa-IR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date)
}

function checkText(label, raw) {
  if (raw.includes('\u200c')) throw new Error(`${label}: contains ZWNJ (U+200C)`)
  if (raw.includes('\u2014')) throw new Error(`${label}: contains em dash (U+2014)`)
}

function cardSource(card) {
  const lines = ['href', 'cover', 'alt', 'category', 'title', 'excerpt', 'date', 'read'].map(
    (key) => `      ${key}: ${JSON.stringify(card[key] ?? '')},`,
  )
  return `    {\n${lines.join('\n')}\n    },\n`
}

const queue = readJson(QUEUE_FILE)
if (!Array.isArray(queue)) throw new Error('article-bank/queue.json must be an array')
const due = queue.filter((e) => e.status === 'queued' && e.publishDate <= today)

const site = readJson(SITE_FILE)
let indexSource = fs.readFileSync(INDEX_FILE, 'utf-8')
const published = []

for (const entry of due) {
  const { slug, publishDate } = entry
  if (!SLUG_RE.test(slug)) throw new Error(`bad slug in queue: ${slug}`)
  const dir = path.join(BANK, 'articles', slug)
  const pages = {}
  for (const lang of ['fa', 'en']) {
    const raw = fs.readFileSync(path.join(dir, `${lang}.json`), 'utf-8')
    checkText(`${slug}/${lang}.json`, raw)
    pages[lang] = JSON.parse(raw)
    const expectedPath = `${lang === 'en' ? 'en/' : ''}articles/${slug}/index.html`
    if (pages[lang].path !== expectedPath) {
      throw new Error(`${slug}/${lang}.json path is ${pages[lang].path}, expected ${expectedPath}`)
    }
    for (const item of pages[lang].jsonld || []) {
      if (item && item['@type'] === 'Article') {
        item.datePublished = publishDate
        item.dateModified = publishDate
      }
    }
  }
  const cardRaw = fs.readFileSync(path.join(dir, 'card.json'), 'utf-8')
  checkText(`${slug}/card.json`, cardRaw)
  const card = JSON.parse(cardRaw)
  for (const lang of ['fa', 'en']) {
    if (!card[lang]?.href?.includes(`/articles/${slug}/`)) throw new Error(`${slug} card.${lang}.href mismatch`)
    card[lang].date = displayDate(publishDate, lang)
  }
  const covers = fs.readdirSync(path.join(dir, 'covers')).filter((f) => f.endsWith('.b64'))
  if (covers.length === 0) throw new Error(`${slug}: no covers/*.b64`)
  for (const cover of covers) {
    const raw = fs.readFileSync(path.join(dir, 'covers', cover), 'utf-8').trim()
    if (!/^[A-Za-z0-9+/=\s]+$/.test(raw) || Buffer.from(raw, 'base64').length === 0) {
      throw new Error(`${slug}/covers/${cover}: not valid base64`)
    }
  }

  console.log(`${dryRun ? '[dry-run] would publish' : 'publishing'} ${slug} (due ${publishDate})`)
  published.push(slug)
  if (dryRun) continue

  fs.mkdirSync(PAGES_DIR, { recursive: true })
  fs.mkdirSync(COVERS_DIR, { recursive: true })
  writeJson(path.join(PAGES_DIR, `articles__${slug}__index.json`), pages.fa)
  writeJson(path.join(PAGES_DIR, `en__articles__${slug}__index.json`), pages.en)
  for (const cover of covers) fs.copyFileSync(path.join(dir, 'covers', cover), path.join(COVERS_DIR, cover))

  for (const lang of ['fa', 'en']) {
    if (!site.pages.some((p) => p.path === pages[lang].path)) {
      site.pages.push({
        path: pages[lang].path,
        lang,
        title: pages[lang].title,
        blocks: Array.isArray(pages[lang].blocks) ? pages[lang].blocks.length : 0,
        hero: false,
      })
    }
  }

  // Insert en card first so the fa insertion point offset stays valid.
  const marker = '    articles: [\n'
  const first = indexSource.indexOf(marker)
  const second = indexSource.indexOf(marker, first + marker.length)
  if (first < 0 || second < 0) throw new Error('articlesIndex.ts: articles arrays not found')
  if (!indexSource.includes(`href: ${JSON.stringify(card.en.href)}`)) {
    indexSource = indexSource.slice(0, second + marker.length) + cardSource(card.en) + indexSource.slice(second + marker.length)
  }
  if (!indexSource.includes(`href: ${JSON.stringify(card.fa.href)}`)) {
    indexSource = indexSource.slice(0, first + marker.length) + cardSource(card.fa) + indexSource.slice(first + marker.length)
  }

  entry.status = 'published'
  entry.publishedAt = today
}

if (!dryRun && published.length > 0) {
  writeJson(SITE_FILE, site)
  fs.writeFileSync(INDEX_FILE, indexSource, 'utf-8')
  writeJson(QUEUE_FILE, queue)
}

console.log(published.length ? `${dryRun ? 'due' : 'published'}: ${published.join(', ')}` : `nothing due on ${today}`)
if (process.env.GITHUB_OUTPUT) {
  fs.appendFileSync(process.env.GITHUB_OUTPUT, `published=${published.length > 0}\nslugs=${published.join(',')}\n`)
}
