/*
 * dadmor admin service: contact inbox + bilingual article editor.
 * Node built-ins only; intended to replace /opt/dadmor-admin/server.mjs
 * after the owner approves deployment. Nginx keeps proxying /admin and
 * /api/contact to 127.0.0.1:8090.
 */
import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DATA_DIR = path.resolve(process.env.DM_DATA_DIR || '/var/lib/dadmor-admin')
const STORE_DIR = path.resolve(process.env.DM_ARTICLES_DIR || path.join(DATA_DIR, 'articles'))
const SOURCE_DIR = path.resolve(process.env.DM_SITE_SOURCE_DIR || '/opt/dadmor-src')
const WEB_ROOT = path.resolve(process.env.DM_WEB_ROOT || '/var/www/dadmor')
const ASSETS_STASH_DIR = path.resolve(process.env.DM_ASSETS_STASH_DIR || '/var/lib/dadmor/assets-stash')
const DEPLOY_LOCK_FILE = path.resolve(process.env.DM_DEPLOY_LOCK_FILE || '/var/lock/dadmor-deploy.lock')
const PORT = Number(process.env.DM_PORT || 8090)
const AUTH_FILE = path.join(DATA_DIR, 'auth.json')
const SUBS_FILE = path.join(DATA_DIR, 'submissions.json')
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const MAX_COVER_BODY_BYTES = Math.ceil(MAX_UPLOAD_BYTES / 3) * 4 + 16 * 1024
const MAX_JSON_BYTES = 1024 * 1024
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ID_RE = /^[a-z0-9-]{1,80}$/i

const STATUS = { new: 'جدید', seen: 'دیده شده', replied: 'پاسخ داده شده' }
const STATUS_TEXT = { draft: 'پیش نویس', published: 'منتشرشده', deleted: 'حذف شده' }
const HTML_TAGS = new Set([
  'p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u',
  'blockquote', 'a', 'br', 'hr', 'div', 'span', 'code', 'pre', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
])
const VOID_TAGS = new Set(['br', 'hr'])
const DROP_CONTENT_TAGS = new Set(['script', 'style', 'iframe', 'object', 'embed', 'svg', 'math', 'template'])

await fs.mkdir(DATA_DIR, { recursive: true })
await fs.mkdir(STORE_DIR, { recursive: true })

let legacyAuth = {}
try {
  legacyAuth = JSON.parse(await fs.readFile(AUTH_FILE, 'utf8'))
} catch (error) {
  if (error?.code !== 'ENOENT') {
    console.error('Could not read legacy admin auth configuration.')
    process.exit(1)
  }
}

const envUser = String(process.env.DM_ADMIN_USER || '').trim()
const envPassword = process.env.DM_ADMIN_PASSWORD
if ((envUser && !envPassword) || (!envUser && envPassword)) {
  console.error('Set both DM_ADMIN_USER and DM_ADMIN_PASSWORD, or neither to use the existing hashed auth.json during migration.')
  process.exit(1)
}
const ADMIN_USER = envUser || String(legacyAuth.user || '')
const passwordSalt = envPassword ? crypto.randomBytes(16).toString('hex') : String(legacyAuth.salt || '')
const passwordHash = envPassword
  ? crypto.scryptSync(envPassword, passwordSalt, 64)
  : Buffer.from(String(legacyAuth.hash || ''), 'hex')
const SESSION_SECRET = String(process.env.DM_ADMIN_SESSION_SECRET || legacyAuth.secret || crypto.randomBytes(32).toString('hex'))
if (!ADMIN_USER || passwordHash.length !== 64) {
  console.error('Admin login is not configured. Set DM_ADMIN_USER and DM_ADMIN_PASSWORD or provision the existing hashed auth.json.')
  process.exit(1)
}
if (!legacyAuth.secret && !process.env.DM_ADMIN_SESSION_SECRET) {
  console.warn('DM_ADMIN_SESSION_SECRET is unset; sessions will be invalidated when this process restarts.')
}

function loadSubs() {
  try {
    const data = JSON.parse(requireTextSync(SUBS_FILE))
    return Array.isArray(data) ? data : []
  } catch {
    return []
  }
}
function requireTextSync(file) {
  return fsSync.readFileSync(file, 'utf8')
}
function saveSubs(list) {
  const tmp = `${SUBS_FILE}.tmp`
  fsSync.writeFileSync(tmp, JSON.stringify(list, null, 2))
  fsSync.renameSync(tmp, SUBS_FILE)
}

// The contact inbox is intentionally retained from the existing single /admin panel.
import fsSync from 'node:fs'

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])
const htmlText = (value) => String(value ?? '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&#39;|&apos;/gi, "'").replace(/&quot;/gi, '"').replace(/\s+/g, ' ').trim()
const faDate = (iso) => {
  try { return new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso)) } catch { return String(iso || '') }
}

function responseHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'same-origin',
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'",
    ...extra,
  }
}
function send(res, status, body, contentType = 'text/html; charset=utf-8', extra = {}) {
  res.writeHead(status, responseHeaders({ 'Content-Type': contentType, 'Cache-Control': 'no-store', ...extra }))
  res.end(body)
}
function sendJson(res, status, data, extra = {}) {
  send(res, status, JSON.stringify(data), 'application/json; charset=utf-8', extra)
}
function page(title, inner, withScript = false) {
  return '<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex, nofollow"><title>' + escapeHtml(title) + '</title>' +
    '<link rel="stylesheet" href="/admin/assets/admin.css"></head><body>' + inner +
    (withScript ? '<script src="/admin/assets/admin.js" defer></script>' : '') + '</body></html>'
}
function loginPage(error = '') {
  return page('ورود به پنل دادمور',
    '<main class="wrap login"><div class="brand-mark">دادمور</div><h1>پنل مدیریت دادمور</h1><p class="sub">درخواست های تماس و مقاله ها</p>' +
    (error ? '<div class="err">' + escapeHtml(error) + '</div>' : '') +
    '<form method="POST" action="/admin/login"><label for="u">نام کاربری</label>' +
    '<input id="u" name="user" autocomplete="username" required>' +
    '<label for="p">رمز عبور</label><input id="p" name="pass" type="password" autocomplete="current-password" required>' +
    '<button type="submit" class="primary login-submit">ورود</button></form></main>')
}
function signSession() {
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 7 * 24 * 3600 * 1000, csrf: crypto.randomBytes(24).toString('base64url') })).toString('base64url')
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
  return `${payload}.${sig}`
}
function getSession(req) {
  const cookie = String(req.headers.cookie || '').match(/(?:^|;\s*)dm_admin=([^;]+)/)?.[1]
  if (!cookie) return null
  const [payload, signature] = cookie.split('.')
  if (!payload || !signature) return null
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url')
  const actualBytes = Buffer.from(signature)
  const expectedBytes = Buffer.from(expected)
  if (actualBytes.length !== expectedBytes.length || !crypto.timingSafeEqual(actualBytes, expectedBytes)) return null
  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return session.exp > Date.now() && typeof session.csrf === 'string' ? session : null
  } catch {
    return null
  }
}
function checkPassword(user, pass) {
  if (user !== ADMIN_USER) return false
  const candidate = crypto.scryptSync(pass, passwordSalt, 64)
  return candidate.length === passwordHash.length && crypto.timingSafeEqual(candidate, passwordHash)
}
function sameOrigin(req) {
  const origin = req.headers.origin
  if (!origin) return true
  try { return new URL(origin).host === String(req.headers.host || '') } catch { return false }
}
function requireCsrf(req, session, body) {
  if (!session || !sameOrigin(req)) return false
  const token = String(req.headers['x-csrf-token'] || body?.csrf || '')
  return token.length === session.csrf.length && crypto.timingSafeEqual(Buffer.from(token), Buffer.from(session.csrf))
}
function cookieFor(req, token, maxAge) {
  const host = String(req.headers.host || '')
  const secure = !/^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host)
  return `dm_admin=${token}; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`
}
const loginFails = new Map()
function loginLocked(ip) {
  const rec = loginFails.get(ip)
  if (!rec) return false
  if (Date.now() - rec.last > 10 * 60 * 1000) { loginFails.delete(ip); return false }
  return rec.count >= 5
}
function noteLoginFail(ip) {
  const rec = loginFails.get(ip) || { count: 0, last: 0 }
  rec.count += 1
  rec.last = Date.now()
  loginFails.set(ip, rec)
}
function readBody(req, limit = MAX_JSON_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    let tooLarge = false
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limit) { tooLarge = true; return }
      if (!tooLarge) chunks.push(chunk)
    })
    req.on('end', () => tooLarge ? reject(Object.assign(new Error('request too large'), { status: 413 })) : resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}
async function readFields(req, limit = MAX_JSON_BYTES) {
  const raw = await readBody(req, limit)
  if ((req.headers['content-type'] || '').includes('application/json')) {
    try { return JSON.parse(raw) } catch { throw Object.assign(new Error('invalid JSON'), { status: 400 }) }
  }
  return Object.fromEntries(new URLSearchParams(raw))
}
function notifyTelegram(sub) {
  const token = process.env.TG_BOT_TOKEN
  const chats = (process.env.TG_CHAT_IDS || '').split(',').map((item) => item.trim()).filter(Boolean)
  if (!token || chats.length === 0) return
  const contactLabel = sub.contactType === 'mobile' ? 'موبایل' : 'ایمیل'
  const contactValue = sub.contact || sub.email || ''
  const text = 'درخواست تماس جدید در دادمور\nنام: ' + sub.name + '\n' + contactLabel + ': ' + contactValue + '\nخدمت: ' + sub.service + '\n\n' + sub.message
  for (const chat of chats) {
    fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }),
    }).catch(() => {})
  }
}

function inboxHtml(subs, csrf) {
  const counts = { new: 0, seen: 0, replied: 0 }
  for (const sub of subs) counts[sub.status] = (counts[sub.status] || 0) + 1
  const cards = subs.map((sub) =>
    '<article class="card' + (sub.status === 'new' ? ' new' : '') + '">' +
    '<div class="meta"><span class="name">' + escapeHtml(sub.name) + '</span><span>' + escapeHtml(sub.contact || sub.email || '') + '</span>' +
    '<span>' + escapeHtml(sub.service) + '</span>' + (sub.channel ? '<span>پاسخ از راه: ' + escapeHtml(sub.channel) + '</span>' : '') +
    '<span>' + escapeHtml(faDate(sub.ts)) + '</span><span class="badge' + (sub.status === 'new' ? ' new' : '') + '">' + escapeHtml(STATUS[sub.status] || sub.status) + '</span></div>' +
    '<div class="msg">' + escapeHtml(sub.message) + '</div>' +
    '<form class="row" method="POST" action="/admin/update"><input type="hidden" name="csrf" value="' + escapeHtml(csrf) + '">' +
    '<input type="hidden" name="id" value="' + escapeHtml(sub.id) + '">' +
    Object.keys(STATUS).map((key) => '<button name="status" value="' + key + '"' + (sub.status === key ? ' class="on"' : '') + '>' + STATUS[key] + '</button>').join('') +
    '<button name="status" value="delete" class="danger">حذف</button></form></article>'
  ).join('')
  return '<div class="top"><div><h2>درخواست های تماس</h2><p class="sub">مجموع ' + subs.length + ' درخواست، ' + counts.new + ' جدید، ' + counts.seen + ' دیده شده، ' + counts.replied + ' پاسخ داده شده</p></div></div>' +
    (subs.length ? cards : '<p class="empty">هنوز درخواستی ثبت نشده است.</p>')
}
function adminPage(subs, session) {
  return page('پنل مدیریت دادمور',
    '<main class="wrap admin-wrap"><header class="admin-header"><div><p class="eyebrow">DADMOR / ADMIN</p><h1>پنل مدیریت دادمور</h1><p class="sub">پیام های تماس و مدیریت مقاله ها</p></div>' +
    '<form method="POST" action="/admin/logout"><input type="hidden" name="csrf" value="' + escapeHtml(session.csrf) + '"><button type="submit" class="quiet">خروج</button></form></header>' +
    '<nav class="admin-tabs" aria-label="بخش های پنل"><button type="button" class="tab active" data-tab="contacts">درخواست های تماس</button><button type="button" class="tab" data-tab="articles">مقاله ها</button></nav>' +
    '<section id="contacts-panel" class="tab-panel">' + inboxHtml(subs, session.csrf) + '</section>' +
    '<section id="articles-panel" class="tab-panel" hidden><div class="article-toolbar"><div><h2>مقاله ها</h2><p class="sub">پیش نویس ها و مقاله های منتشرشده</p></div><button id="new-article" type="button" class="primary">مقالهٔ تازه</button></div>' +
    '<div class="article-filters"><input id="article-search" type="search" placeholder="جستجو در عنوان یا اسلاگ…" aria-label="جستجوی مقاله ها"><select id="article-status" aria-label="وضعیت مقاله"><option value="all">همهٔ وضعیت ها</option><option value="draft">پیش نویس</option><option value="published">منتشرشده</option></select></div>' +
    '<div id="article-list" class="article-list"><p class="empty">در حال بارگذاری…</p></div>' +
    '<form id="article-editor" class="article-editor" hidden><div class="editor-top"><div><p class="eyebrow">ویرایش مقاله</p><h2 id="editor-heading">مقالهٔ تازه</h2></div><button id="close-editor" type="button" class="quiet">بازگشت به فهرست</button></div>' +
    '<input id="article-id" type="hidden"><div class="form-grid"><label>اسلاگ (لاتین)<input id="article-slug" required pattern="[a-z0-9]+(?:-[a-z0-9]+)*" placeholder="sample-article" autocomplete="off"></label><label>تاریخ انتشار<input id="article-date" type="date" required></label>' +
    '<label>دستهٔ فارسی<input id="category-fa"></label><label>دستهٔ انگلیسی<input id="category-en" dir="ltr"></label><label>برچسب های فارسی، با ویرگول جدا کنید<input id="tags-fa" placeholder="فروش آنلاین، سئو"></label><label>برچسب های انگلیسی، با ویرگول جدا کنید<input id="tags-en" placeholder="e-commerce, SEO" dir="ltr"></label></div>' +
    '<div class="language-tabs"><button type="button" class="lang-tab active" data-lang="fa">فارسی</button><button type="button" class="lang-tab" data-lang="en">English</button></div>' +
    '<section class="language-editor active" data-language="fa" dir="rtl"><label>عنوان مقاله<input id="title-fa"></label><label>توضیح متا<input id="meta-fa" maxlength="300"><small>حدود ۱۲۰ تا ۱۶۰ نویسه مناسب است.</small></label><label>متن کامل</label><div class="editor-toolbar" role="toolbar" aria-label="ابزارهای ویرایش"><button type="button" data-command="bold"><strong>ضخیم</strong></button><button type="button" data-command="italic"><em>خمیده</em></button><button type="button" data-command="formatBlock" data-value="H2">عنوان بخش</button><button type="button" data-command="insertUnorderedList">فهرست</button><button type="button" data-command="formatBlock" data-value="BLOCKQUOTE">نقل قول</button></div><div id="body-fa" class="rich-editor" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="متن مقاله را اینجا بنویسید…"></div></section>' +
    '<section class="language-editor" data-language="en" dir="ltr"><label>Article title<input id="title-en" dir="ltr"></label><label>Meta description<input id="meta-en" maxlength="300" dir="ltr"><small>About 120–160 characters works well.</small></label><label>Full article text</label><div class="editor-toolbar" role="toolbar" aria-label="Formatting tools"><button type="button" data-command="bold"><strong>Bold</strong></button><button type="button" data-command="italic"><em>Italic</em></button><button type="button" data-command="formatBlock" data-value="H2">Section heading</button><button type="button" data-command="insertUnorderedList">List</button><button type="button" data-command="formatBlock" data-value="BLOCKQUOTE">Quote</button></div><div id="body-en" class="rich-editor" contenteditable="true" role="textbox" aria-multiline="true" data-placeholder="Write the article here…"></div></section>' +
    '<div class="cover-section"><div><h3>کاور مقاله</h3><p class="sub">عکس در مرورگر به JPEG کم حجم تبدیل می شود.</p></div><input id="cover-file" type="file" accept="image/jpeg,image/png,image/webp"><input id="cover-path" type="hidden"><input id="cover-name" type="hidden"><div class="cover-preview-wrap"><img id="cover-preview" alt="پیش نمایش کاور" hidden><span id="cover-empty">هنوز کاوری انتخاب نشده</span></div><div class="form-grid"><label>متن جایگزین فارسی<input id="cover-alt-fa"></label><label>English alt text<input id="cover-alt-en" dir="ltr"></label></div></div>' +
    '<div class="editor-actions"><span id="editor-status" class="editor-status" aria-live="polite"></span><button id="save-draft" type="button" class="quiet">ذخیرهٔ پیش نویس</button><button id="return-draft" type="button" class="quiet" hidden>برگرداندن به پیش نویس</button><button id="publish-article" type="button" class="primary">انتشار</button><button id="delete-article" type="button" class="danger" hidden>حذف مقاله</button></div></form></section>' +
    '<div id="admin-notice" class="notice" aria-live="polite" hidden></div></main>', true)
}

function parseFields(raw) {
  try { return JSON.parse(raw) } catch { return {} }
}
function decodeTextEntities(value) {
  return String(value ?? '').replace(/&colon;/gi, ':').replace(/&tab;|&newline;/gi, '').replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code))).replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
}
function safeHref(raw) {
  const value = decodeTextEntities(String(raw ?? '')).replace(/[\u0000-\u0020\u007f]/g, '').trim()
  if (/^https?:\/\//i.test(value) || /^mailto:/i.test(value) || /^\/(?!\/)/.test(value) || /^#[a-z0-9_-]+$/i.test(value)) return value
  return ''
}
function escapeTextPreservingEntities(text) {
  return String(text).replace(/&(?!#\d+;|#x[\da-f]+;|[a-z][a-z\d]+;)/gi, '&amp;').replace(/>/g, '&gt;')
}
function findTagEnd(input, start) {
  let quote = ''
  for (let index = start; index < input.length; index += 1) {
    const char = input[index]
    if (quote) { if (char === quote) quote = ''; continue }
    if (char === '"' || char === "'") { quote = char; continue }
    if (char === '>') return index
  }
  return -1
}
function sanitizeRichHtml(input) {
  const source = String(input ?? '').slice(0, 250_000)
  let output = ''
  let cursor = 0
  let dropTag = ''
  let dropDepth = 0
  const openTags = []
  while (cursor < source.length) {
    const start = source.indexOf('<', cursor)
    if (start === -1) { if (!dropTag) output += escapeTextPreservingEntities(source.slice(cursor)); break }
    if (start > cursor && !dropTag) output += escapeTextPreservingEntities(source.slice(cursor, start))
    if (source.startsWith('<!--', start)) {
      const endComment = source.indexOf('-->', start + 4)
      cursor = endComment === -1 ? source.length : endComment + 3
      continue
    }
    const end = findTagEnd(source, start + 1)
    if (end === -1) { if (!dropTag) output += '&lt;'; cursor = start + 1; continue }
    const raw = source.slice(start + 1, end)
    const match = raw.match(/^\s*(\/)?\s*([a-z][a-z0-9-]*)\b([\s\S]*)$/i)
    if (!match) { if (!dropTag) output += '&lt;'; cursor = start + 1; continue }
    const closing = Boolean(match[1])
    const tag = match[2].toLowerCase()
    const rest = match[3]
    cursor = end + 1
    if (dropTag) {
      if (tag === dropTag) {
        if (closing) dropDepth -= 1
        else dropDepth += 1
        if (dropDepth <= 0) { dropTag = ''; dropDepth = 0 }
      }
      continue
    }
    if (DROP_CONTENT_TAGS.has(tag) && !closing) { dropTag = tag; dropDepth = 1; continue }
    if (!HTML_TAGS.has(tag)) continue
    if (closing) {
      if (VOID_TAGS.has(tag)) continue
      const position = openTags.lastIndexOf(tag)
      if (position < 0) continue
      for (let index = openTags.length - 1; index >= position; index -= 1) output += `</${openTags.pop()}>`
      continue
    }
    if (tag === 'a') {
      const attr = rest.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
      const href = safeHref(attr?.[1] ?? attr?.[2] ?? attr?.[3] ?? '')
      output += href ? `<a href="${escapeHtml(href)}" rel="noopener noreferrer">` : '<a>'
    } else {
      output += `<${tag}>`
    }
    if (VOID_TAGS.has(tag)) continue
    openTags.push(tag)
  }
  while (openTags.length) output += `</${openTags.pop()}>`
  return output
}
function plainText(html) { return htmlText(html).replace(/\s+/g, ' ').trim() }
function countWords(html) { return Math.max(1, plainText(html).split(/\s+/u).filter(Boolean).length) }
function readTime(html, lang) {
  const minutes = Math.max(1, Math.ceil(countWords(html) / (lang === 'fa' ? 180 : 200)))
  return lang === 'fa' ? `${minutes} دقیقه خواندن` : `${minutes} min read`
}
function normalizeDate(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return ''
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value ? '' : value
}
function safeCoverPath(value) {
  const cover = String(value || '').trim()
  return /^\/covers\/[a-z0-9][a-z0-9._-]{1,140}\.(?:jpg|jpeg|png|webp)$/i.test(cover) && !cover.includes('..') ? cover : ''
}
function blocksToEditorHtml(blocks, parentClass = '') {
  if (!Array.isArray(blocks)) return ''
  const output = []
  for (const block of blocks) {
    if (!block || typeof block !== 'object') continue
    const cls = String(block.class || '')
    if (block.t === 'group') {
      if (/\b(?:breadcrumb|art-head|art-toc|art-summary|art-cover|art-related|service-cta)\b/.test(cls)) continue
      output.push(blocksToEditorHtml(block.blocks, cls))
    } else if (block.t === 'raw') {
      const html = String(block.html || '')
      if (/data-articles-index|data-work-index|<form|art-related/.test(html)) continue
      output.push(sanitizeRichHtml(html))
    } else if (block.t === 'p') {
      output.push(`<p>${sanitizeRichHtml(String(block.html || ''))}</p>`)
    } else if (block.t === 'heading') {
      const level = Math.max(2, Math.min(4, Number(block.level) || 2))
      output.push(`<h${level}>${sanitizeRichHtml(String(block.html || ''))}</h${level}>`)
    } else if (block.t === 'list' && Array.isArray(block.items)) {
      const tag = block.ordered ? 'ol' : 'ul'
      output.push(`<${tag}>${block.items.map((item) => `<li>${sanitizeRichHtml(String(item))}</li>`).join('')}</${tag}>`)
    } else if (block.t === 'table') {
      const headers = Array.isArray(block.headers) ? block.headers : []
      const rows = Array.isArray(block.rows) ? block.rows : []
      const head = headers.length ? `<thead><tr>${headers.map((cell) => `<th>${sanitizeRichHtml(String(cell))}</th>`).join('')}</tr></thead>` : ''
      const body = `<tbody>${rows.map((row) => `<tr>${(Array.isArray(row) ? row : []).map((cell) => `<td>${sanitizeRichHtml(String(cell))}</td>`).join('')}</tr>`).join('')}</tbody>`
      output.push(`<table>${head}${body}</table>`)
    } else if (block.t === 'group') {
      output.push(blocksToEditorHtml(block.blocks, parentClass))
    }
  }
  return output.join('\n')
}
function rawBlocks(blocks, output = []) {
  for (const block of Array.isArray(blocks) ? blocks : []) {
    if (!block || typeof block !== 'object') continue
    if (block.t === 'raw') output.push(String(block.html || ''))
    if (Array.isArray(block.blocks)) rawBlocks(block.blocks, output)
  }
  return output
}
function legacyPageToLocale(page, lang) {
  if (!page) return null
  const raws = rawBlocks(page.blocks)
  const h1 = raws.map((html) => html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]).find(Boolean)
  const category = raws.map((html) => html.match(/<p\s+class="art-cat"[^>]*>([\s\S]*?)<\/p>/i)?.[1]).find(Boolean)
  const image = raws.map((html) => html.match(/<img\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/i)?.[1]).find(Boolean)
  const alt = raws.map((html) => html.match(/<img\b[^>]*\balt=["']([^"']*)["']/i)?.[1]).find(Boolean)
  const articleSchema = Array.isArray(page.jsonld) ? page.jsonld.find((schema) => schema?.['@type'] === 'Article') : null
  return {
    title: plainText(h1 || page.title).replace(/\s*\|\s*dadmor$/i, ''),
    metaDescription: String(page.description || ''),
    bodyHtml: blocksToEditorHtml(page.blocks),
    category: plainText(category || ''),
    coverPath: safeCoverPath(image),
    coverAlt: plainText(alt || ''),
    publishedAt: normalizeDate(articleSchema?.datePublished) || new Date().toISOString().slice(0, 10),
  }
}
async function readLegacyArticles() {
  const pageDir = path.join(SOURCE_DIR, 'src/data/pages')
  let names = []
  try { names = await fs.readdir(pageDir) } catch { return [] }
  const grouped = new Map()
  for (const name of names.filter((entry) => /^(?:en__)?articles__.+__index\.json$/.test(entry))) {
    try {
      const page = JSON.parse(await fs.readFile(path.join(pageDir, name), 'utf8'))
      const match = String(page.path || '').match(/^(?:en\/)?articles\/([^/]+)\/index\.html$/)
      if (!match || !SLUG_RE.test(match[1])) continue
      const slug = match[1]
      const lang = page.lang === 'en' ? 'en' : 'fa'
      const article = grouped.get(slug) || { slug, id: `legacy-${slug}`, status: 'published', category: {}, tags: { fa: [], en: [] }, previousSlugs: [], cover: { file: '', path: '', alt: {} }, fa: null, en: null, source: 'legacy' }
      article[lang] = legacyPageToLocale(page, lang)
      article.category[lang] = article[lang].category
      article.cover.path ||= article[lang].coverPath
      article.cover.alt[lang] = article[lang].coverAlt
      article.publishedAt ||= article[lang].publishedAt
      grouped.set(slug, article)
    } catch {
      // One malformed historic page should not hide the rest of the panel.
    }
  }
  return [...grouped.values()]
}
async function readStoredArticles() {
  let names = []
  try { names = await fs.readdir(STORE_DIR) } catch { return [] }
  const result = []
  for (const name of names.filter((entry) => /^[a-z0-9-]+\.json$/i.test(entry))) {
    try {
      const article = JSON.parse(await fs.readFile(path.join(STORE_DIR, name), 'utf8'))
      if (article && typeof article.id === 'string' && typeof article.slug === 'string') result.push(article)
    } catch {
      // Ignore damaged records in the UI list; build-time validation will report the filename.
    }
  }
  return result
}
async function getArticleById(id) {
  const stored = (await readStoredArticles()).find((article) => article.id === id)
  if (stored) return { ...stored, source: 'cms' }
  if (!id.startsWith('legacy-')) return null
  const slug = id.slice('legacy-'.length)
  if (!SLUG_RE.test(slug)) return null
  return (await readLegacyArticles()).find((article) => article.slug === slug) || null
}
async function listArticles() {
  const stored = await readStoredArticles()
  const managed = new Set()
  for (const article of stored) {
    managed.add(article.slug)
    for (const oldSlug of Array.isArray(article.previousSlugs) ? article.previousSlugs : []) managed.add(oldSlug)
  }
  const legacy = (await readLegacyArticles()).filter((article) => !managed.has(article.slug))
  return [...stored.filter((article) => article.status !== 'deleted'), ...legacy]
    .sort((a, b) => String(b.updatedAt || b.publishedAt || '').localeCompare(String(a.updatedAt || a.publishedAt || '')))
    .map((article) => ({
      id: article.id, slug: article.slug, status: article.status, titleFa: article.fa?.title || '', titleEn: article.en?.title || '',
      category: article.category || {}, publishedAt: article.publishedAt || '', updatedAt: article.updatedAt || '', source: article.source || 'cms',
    }))
}
function fileForId(id) {
  if (!ID_RE.test(id)) throw Object.assign(new Error('شناسهٔ مقاله معتبر نیست.'), { status: 400 })
  return path.join(STORE_DIR, `${id}.json`)
}
async function readRecordAt(file) {
  try { return JSON.parse(await fs.readFile(file, 'utf8')) } catch (error) { if (error?.code === 'ENOENT') return null; throw error }
}
async function writeRecord(record) {
  const file = fileForId(record.id)
  const temp = `${file}.${crypto.randomUUID()}.tmp`
  await fs.writeFile(temp, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 })
  await fs.rename(temp, file)
}
function parseTags(value) {
  if (Array.isArray(value)) return [...new Set(value.map((item) => String(item).trim()).filter(Boolean))].slice(0, 20)
  return [...new Set(String(value || '').split(/[,،\n]/).map((item) => item.trim()).filter(Boolean))].slice(0, 20)
}
function cleanLocale(value = {}) {
  return {
    title: String(value.title || '').trim().slice(0, 200),
    metaDescription: String(value.metaDescription || '').trim().slice(0, 300),
    bodyHtml: sanitizeRichHtml(value.bodyHtml || ''),
  }
}
function makeRecord(body, id, previous, legacySource = null) {
  const slug = String(body.slug || '').trim().toLowerCase()
  if (!SLUG_RE.test(slug)) throw Object.assign(new Error('اسلاگ باید فقط با حروف لاتین کوچک، عدد و خط تیره باشد.'), { status: 400 })
  const status = body.status === 'published' ? 'published' : 'draft'
  const coverFile = String(body.cover?.file || '').trim()
  const coverPath = safeCoverPath(body.cover?.path)
  if (coverFile && !/^cms-[a-z0-9-]+\.jpg$/i.test(coverFile)) throw Object.assign(new Error('نام فایل کاور معتبر نیست.'), { status: 400 })
  if (coverFile && coverPath !== `/covers/${coverFile}`) throw Object.assign(new Error('مسیر کاور معتبر نیست.'), { status: 400 })
  const cover = {
    file: coverFile,
    path: coverPath || String(legacySource?.cover?.path || ''),
    alt: {
      fa: String(body.cover?.alt?.fa || '').trim().slice(0, 300),
      en: String(body.cover?.alt?.en || '').trim().slice(0, 300),
    },
  }
  if (!cover.file && !cover.path && legacySource?.cover?.path) cover.path = legacySource.cover.path
  const previousSlugs = new Set([...(previous?.previousSlugs || []), ...(legacySource?.previousSlugs || [])].filter((old) => SLUG_RE.test(old)))
  const oldSlug = previous?.slug || legacySource?.slug
  if (oldSlug && oldSlug !== slug) previousSlugs.add(oldSlug)
  previousSlugs.delete(slug)
  const date = normalizeDate(body.publishedAt)
  if (!date) throw Object.assign(new Error('تاریخ انتشار را وارد کنید.'), { status: 400 })
  const record = {
    id,
    slug,
    previousSlugs: [...previousSlugs],
    status,
    category: { fa: String(body.category?.fa || '').trim().slice(0, 80), en: String(body.category?.en || '').trim().slice(0, 80) },
    tags: { fa: parseTags(body.tags?.fa), en: parseTags(body.tags?.en) },
    publishedAt: date,
    updatedAt: new Date().toISOString(),
    createdAt: previous?.createdAt || legacySource?.createdAt || new Date().toISOString(),
    cover,
    fa: cleanLocale(body.fa),
    en: cleanLocale(body.en),
  }
  if (status === 'published') {
    if (!record.fa.title || !record.fa.metaDescription || !plainText(record.fa.bodyHtml) || !record.category.fa) throw Object.assign(new Error('برای انتشار، عنوان، توضیح متا، متن و دستهٔ فارسی را کامل کنید.'), { status: 400 })
    if (!record.en.title || !record.en.metaDescription || !plainText(record.en.bodyHtml) || !record.category.en) throw Object.assign(new Error('برای انتشار، عنوان، توضیح متا، متن و دستهٔ انگلیسی را کامل کنید.'), { status: 400 })
    if (!record.cover.path) throw Object.assign(new Error('برای انتشار، کاور مقاله را بارگذاری کنید.'), { status: 400 })
  }
  return record
}
async function assertUniqueSlug(slug, id) {
  const records = await readStoredArticles()
  const conflict = records.find((article) => article.id !== id && (article.slug === slug || (article.previousSlugs || []).includes(slug)))
  if (conflict) throw Object.assign(new Error('این اسلاگ برای مقالهٔ دیگری استفاده شده است.'), { status: 409 })
  const legacy = (await readLegacyArticles()).find((article) => article.slug === slug && article.id !== id)
  const currentlyManaged = records.some((article) => article.slug === slug || (article.previousSlugs || []).includes(slug))
  if (legacy && legacy.id !== id && !currentlyManaged) throw Object.assign(new Error('این اسلاگ قبلاً برای یک مقالهٔ سایت استفاده شده است.'), { status: 409 })
}

let buildLocked = false
let articleMutationLocked = false
const jobs = new Map()
function enterArticleMutation() {
  if (buildLocked || articleMutationLocked) {
    throw Object.assign(new Error('انتشار یا ذخیرهٔ دیگری در حال انجام است؛ چند لحظه دیگر دوباره تلاش کنید.'), { status: 409 })
  }
  articleMutationLocked = true
}
function leaveArticleMutation() {
  articleMutationLocked = false
}
function trimJobs() {
  for (const [id, job] of jobs) {
    if (jobs.size <= 30) break
    if (job.state !== 'running') jobs.delete(id)
  }
}
function captureChild(child) {
  return new Promise((resolve, reject) => {
    let output = ''
    const add = (chunk) => { output = (output + chunk.toString()).slice(-24_000) }
    child.stdout?.on('data', add)
    child.stderr?.on('data', add)
    child.on('error', reject)
    child.on('close', (code) => code === 0 ? resolve(output) : reject(new Error(`Build failed (exit ${code}). ${output.slice(-6000)}`)))
  })
}
async function atomicDeploy() {
  const dist = path.join(SOURCE_DIR, 'dist')
  const parent = path.dirname(WEB_ROOT)
  if (WEB_ROOT === path.parse(WEB_ROOT).root || parent === WEB_ROOT) throw new Error('Unsafe static web root path.')
  await fs.access(path.join(dist, 'index.html'))
  await fs.mkdir(parent, { recursive: true })
  const suffix = crypto.randomUUID()
  const stage = path.join(parent, `.${path.basename(WEB_ROOT)}.next-${suffix}`)
  const backup = path.join(parent, `.${path.basename(WEB_ROOT)}.old-${suffix}`)
  await fs.rm(stage, { recursive: true, force: true })
  await fs.cp(dist, stage, { recursive: true, force: true })
  try {
    await fs.cp(ASSETS_STASH_DIR, stage, { recursive: true, force: true })
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error
  }
  let hadOld = false
  try {
    try { await fs.rename(WEB_ROOT, backup); hadOld = true } catch (error) { if (error?.code !== 'ENOENT') throw error }
    await fs.rename(stage, WEB_ROOT)
  } catch (error) {
    await fs.rm(stage, { recursive: true, force: true }).catch(() => {})
    if (hadOld) {
      try {
        await fs.access(WEB_ROOT)
      } catch {
        await fs.rename(backup, WEB_ROOT).catch((restoreError) => {
          console.error('Static deploy rollback failed:', restoreError.message)
        })
      }
    }
    throw error
  }
  if (hadOld) await fs.rm(backup, { recursive: true, force: true }).catch((error) => console.warn('Could not remove prior static release:', error.message))
}
async function buildAndDeploy() {
  const lock = spawn('flock', ['-x', DEPLOY_LOCK_FILE, 'sh', '-c', 'printf "ready\\n"; cat >/dev/null'], { stdio: ['pipe', 'pipe', 'pipe'] })
  const exited = new Promise((resolve) => {
    lock.once('error', (error) => resolve({ error }))
    lock.once('close', (code) => resolve({ code }))
  })
  try {
    await new Promise((resolve, reject) => {
      lock.stdout.once('data', resolve)
      lock.once('error', reject)
      lock.once('close', (code) => reject(new Error(`Deploy lock exited before acquisition (${code}).`)))
    })
    const env = { ...process.env, DM_SITE_SOURCE_DIR: SOURCE_DIR, DM_ARTICLES_DIR: STORE_DIR }
    const child = spawn('npm', ['run', 'build:all'], { cwd: SOURCE_DIR, env, stdio: ['ignore', 'pipe', 'pipe'] })
    const output = await captureChild(child)
    await atomicDeploy()
    return output
  } finally {
    lock.stdin.end()
    await exited
  }
}
function startBuildJob(recordId, previousStoredRecord, hadStoredRecord) {
  if (buildLocked) throw Object.assign(new Error('انتشار دیگری در حال انجام است؛ چند لحظه دیگر دوباره تلاش کنید.'), { status: 409 })
  buildLocked = true
  const id = crypto.randomUUID()
  const job = { id, state: 'running', startedAt: new Date().toISOString(), message: 'در حال ساخت و انتشار نسخهٔ ایستا…' }
  jobs.set(id, job)
  trimJobs()
  setImmediate(async () => {
    try {
      const output = await buildAndDeploy()
      job.state = 'done'
      job.finishedAt = new Date().toISOString()
      job.message = 'مقاله با موفقیت منتشر شد.'
      job.log = output.slice(-3000)
    } catch (error) {
      let rollbackOk = true
      try {
        const file = fileForId(recordId)
        if (hadStoredRecord && previousStoredRecord) await writeRecord(previousStoredRecord)
        else await fs.rm(file, { force: true })
      } catch (rollbackError) {
        rollbackOk = false
        console.error('Article rollback failed:', rollbackError.message)
      }
      job.state = 'error'
      job.finishedAt = new Date().toISOString()
      job.message = rollbackOk ? 'ساخت یا انتشار انجام نشد؛ تغییر ذخیره شده برگردانده شد.' : 'ساخت یا انتشار ناموفق بود و بازگردانی داده نیاز به بررسی مدیر دارد.'
      job.error = String(error.message || error).slice(-6000)
      console.error('Admin article build failed:', job.error)
    } finally {
      buildLocked = false
    }
  })
  return job
}
async function storeArticle(body, existingId = '') {
  enterArticleMutation()
  try {
  const legacySource = existingId.startsWith('legacy-') ? await getArticleById(existingId) : null
  const id = existingId || crypto.randomUUID()
  const file = fileForId(id)
  const previousStored = await readRecordAt(file)
  const oldForEdit = previousStored || legacySource
  const record = makeRecord(body, id, previousStored, legacySource)
  await assertUniqueSlug(record.slug, id)
  await writeRecord(record)
  const needsBuild = record.status === 'published' || oldForEdit?.status === 'published'
  if (!needsBuild) return { ok: true, article: { id: record.id, slug: record.slug, status: record.status } }
  const job = startBuildJob(id, previousStored, Boolean(previousStored))
  return { ok: true, article: { id: record.id, slug: record.slug, status: record.status }, job: { id: job.id, state: job.state } }
  } finally {
    leaveArticleMutation()
  }
}
async function deleteArticle(id) {
  enterArticleMutation()
  try {
  const file = fileForId(id)
  const previousStored = await readRecordAt(file)
  const legacySource = previousStored ? null : await getArticleById(id)
  const current = previousStored || legacySource
  if (!current || current.status === 'deleted') throw Object.assign(new Error('مقاله پیدا نشد.'), { status: 404 })
  const next = { ...current, id, status: 'deleted', updatedAt: new Date().toISOString(), previousSlugs: current.previousSlugs || [] }
  await writeRecord(next)
  const job = startBuildJob(id, previousStored, Boolean(previousStored))
  return { ok: true, job: { id: job.id, state: job.state } }
  } finally {
    leaveArticleMutation()
  }
}

async function storeCover(body) {
  const dataUrl = String(body.image || '')
  const match = dataUrl.match(/^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/)
  if (!match) throw Object.assign(new Error('کاور باید از نوع JPEG فشرده شده باشد.'), { status: 400 })
  const bytes = Buffer.from(match[1], 'base64')
  if (bytes.length < 4 || bytes.length > MAX_UPLOAD_BYTES || bytes.toString('base64') !== match[1] || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
    throw Object.assign(new Error('فایل کاور معتبر نیست یا حجم آن زیاد است.'), { status: 400 })
  }
  const filename = `cms-${crypto.randomUUID()}.jpg`
  const coverDir = path.join(STORE_DIR, 'covers')
  await fs.mkdir(coverDir, { recursive: true })
  await fs.writeFile(path.join(coverDir, filename), bytes, { mode: 0o600, flag: 'wx' })
  return { ok: true, file: filename, path: `/covers/${filename}`, bytes: bytes.length }
}
function checkSessionOr401(req, res) {
  const session = getSession(req)
  if (!session) { sendJson(res, 401, { ok: false, error: 'لطفاً دوباره وارد شوید.' }); return null }
  return session
}
function checkApiCsrf(req, res, session, body) {
  if (!sameOrigin(req) || !requireCsrf(req, session, body)) { sendJson(res, 403, { ok: false, error: 'درخواست معتبر نیست؛ صفحه را تازه سازی کنید.' }); return false }
  return true
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost')
  const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim()
  try {
    if (url.pathname === '/api/contact' && req.method === 'POST') {
      const fields = await readFields(req, 64 * 1024)
      if (fields['bot-field']) return sendJson(res, 200, { ok: true })
      const name = String(fields.name || '').trim()
      const email = String(fields.email || '').trim()
      const contact = String(fields.contact || email).trim()
      const isEmailContact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)
      const isMobileContact = /^\+?[\d\s().-]{7,20}$/.test(contact) && (contact.match(/\d/g)?.length || 0) >= 7
      const service = String(fields.service || '').trim()
      const message = String(fields.message || '').trim()
      if (!name || !service || !message || (!isEmailContact && !isMobileContact)) return sendJson(res, 400, { ok: false, error: 'invalid' })
      // Preserve the legacy email property for old clients and stored-record readers.
      const contactType = isEmailContact ? 'email' : 'mobile'
      const sub = { id: crypto.randomUUID(), ts: new Date().toISOString(), name, email: isEmailContact ? contact : '', contact, contactType, service, message, channel: String(fields.channel || '').trim(), status: 'new' }
      const list = loadSubs()
      list.unshift(sub)
      saveSubs(list)
      notifyTelegram(sub)
      return sendJson(res, 200, { ok: true })
    }

    if (url.pathname === '/admin/assets/admin.css' || url.pathname === '/admin/assets/admin.js') {
      const name = url.pathname.endsWith('.css') ? 'admin.css' : 'admin-client.js'
      const type = name.endsWith('.css') ? 'text/css; charset=utf-8' : 'text/javascript; charset=utf-8'
      const contents = await fs.readFile(path.join(HERE, name))
      return send(res, 200, contents, type, { 'Cache-Control': 'no-cache' })
    }
    if (url.pathname === '/admin/' && req.method === 'GET') {
      res.writeHead(308, responseHeaders({ Location: '/admin' })); return res.end()
    }
    if (url.pathname === '/admin/login' && req.method === 'POST') {
      if (!sameOrigin(req)) return send(res, 403, loginPage('درخواست معتبر نیست.'), 'text/html; charset=utf-8')
      if (loginLocked(ip)) return send(res, 429, loginPage('تلاش های ناموفق زیاد بوده است. ده دقیقه دیگر دوباره تلاش کنید.'), 'text/html; charset=utf-8')
      const fields = await readFields(req, 64 * 1024)
      if (checkPassword(String(fields.user || ''), String(fields.pass || ''))) {
        loginFails.delete(ip)
        res.writeHead(303, responseHeaders({ Location: '/admin', 'Set-Cookie': cookieFor(req, signSession(), 604800) }))
        return res.end()
      }
      noteLoginFail(ip)
      return send(res, 401, loginPage('نام کاربری یا رمز عبور اشتباه است.'), 'text/html; charset=utf-8')
    }
    if (url.pathname === '/admin/logout' && req.method === 'POST') {
      const session = checkSessionOr401(req, res)
      if (!session) return
      const fields = await readFields(req, 64 * 1024)
      if (!requireCsrf(req, session, fields)) return send(res, 403, loginPage('درخواست معتبر نیست.'), 'text/html; charset=utf-8')
      res.writeHead(303, responseHeaders({ Location: '/admin', 'Set-Cookie': cookieFor(req, '', 0) }))
      return res.end()
    }
    if (url.pathname === '/admin' && req.method === 'GET') {
      const session = getSession(req)
      if (!session) return send(res, 200, loginPage(), 'text/html; charset=utf-8')
      return send(res, 200, adminPage(loadSubs(), session), 'text/html; charset=utf-8')
    }
    if (url.pathname === '/admin/update' && req.method === 'POST') {
      const session = checkSessionOr401(req, res)
      if (!session) return
      const fields = await readFields(req, 64 * 1024)
      if (!requireCsrf(req, session, fields)) return send(res, 403, loginPage('درخواست معتبر نیست.'), 'text/html; charset=utf-8')
      let list = loadSubs()
      if (fields.status === 'delete') list = list.filter((sub) => sub.id !== fields.id)
      else if (STATUS[fields.status]) list = list.map((sub) => sub.id === fields.id ? { ...sub, status: fields.status } : sub)
      saveSubs(list)
      res.writeHead(303, responseHeaders({ Location: '/admin' }))
      return res.end()
    }

    if (url.pathname.startsWith('/admin/api/')) {
      const session = checkSessionOr401(req, res)
      if (!session) return
      if (req.method === 'GET' && url.pathname === '/admin/api/articles') {
        return sendJson(res, 200, { ok: true, articles: await listArticles() }, { 'X-CSRF-Token': session.csrf })
      }
      if (req.method === 'GET' && url.pathname.startsWith('/admin/api/jobs/')) {
        const id = url.pathname.split('/').pop()
        const job = jobs.get(id)
        if (!job) return sendJson(res, 404, { ok: false, error: 'وضعیت انتشار پیدا نشد.' })
        return sendJson(res, 200, { ok: true, job: { id: job.id, state: job.state, message: job.message, error: job.error } }, { 'X-CSRF-Token': session.csrf })
      }
      const coverMatch = url.pathname.match(/^\/admin\/api\/covers\/(cms-[a-z0-9-]+\.jpg)$/i)
      if (coverMatch && req.method === 'GET') {
        const contents = await fs.readFile(path.join(STORE_DIR, 'covers', coverMatch[1]))
        return send(res, 200, contents, 'image/jpeg', { 'Cache-Control': 'private, no-store' })
      }
      if (url.pathname === '/admin/api/covers' && req.method === 'POST') {
        if (!checkApiCsrf(req, res, session, null)) return
        const fields = await readFields(req, MAX_COVER_BODY_BYTES)
        return sendJson(res, 201, await storeCover(fields), { 'X-CSRF-Token': session.csrf })
      }
      if (url.pathname === '/admin/api/articles' && req.method === 'POST') {
        if (!checkApiCsrf(req, res, session, null)) return
        const body = await readFields(req, MAX_JSON_BYTES)
        const result = await storeArticle(body)
        return sendJson(res, result.job ? 202 : 200, result, { 'X-CSRF-Token': session.csrf })
      }
      const articleMatch = url.pathname.match(/^\/admin\/api\/articles\/([a-z0-9-]{1,80})$/i)
      if (articleMatch && req.method === 'GET') {
        const article = await getArticleById(articleMatch[1])
        if (!article || article.status === 'deleted') return sendJson(res, 404, { ok: false, error: 'مقاله پیدا نشد.' })
        return sendJson(res, 200, { ok: true, article }, { 'X-CSRF-Token': session.csrf })
      }
      if (articleMatch && req.method === 'PUT') {
        if (!checkApiCsrf(req, res, session, null)) return
        const body = await readFields(req, MAX_JSON_BYTES)
        const result = await storeArticle(body, articleMatch[1])
        return sendJson(res, result.job ? 202 : 200, result, { 'X-CSRF-Token': session.csrf })
      }
      if (articleMatch && req.method === 'DELETE') {
        if (!checkApiCsrf(req, res, session, null)) return
        const result = await deleteArticle(articleMatch[1])
        return sendJson(res, 202, result, { 'X-CSRF-Token': session.csrf })
      }
      return sendJson(res, 404, { ok: false, error: 'مسیر پیدا نشد.' })
    }
    sendJson(res, 404, { ok: false })
  } catch (error) {
    const status = Number(error?.status) || 500
    if (status >= 500) console.error('Admin request failed:', String(error?.message || error).slice(0, 500))
    if (url.pathname.startsWith('/admin/api/')) return sendJson(res, status, { ok: false, error: status >= 500 ? 'خطایی رخ داد. دوباره تلاش کنید.' : String(error.message || 'درخواست معتبر نیست.') })
    return send(res, status, loginPage(status >= 500 ? 'خطایی رخ داد. دوباره تلاش کنید.' : String(error.message || 'درخواست معتبر نیست.')), 'text/html; charset=utf-8')
  }
})
server.headersTimeout = 15_000
server.requestTimeout = 30_000
server.listen(PORT, '127.0.0.1', () => console.log(`dadmor-admin on 127.0.0.1:${PORT}`))
