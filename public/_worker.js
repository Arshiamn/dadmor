// dadmor Pages advanced-mode worker: contact API + health + admin inbox,
// legacy ?p= 410, journal/خدمات/www redirects, static passthrough.
// Ported from server/admin.mjs validation exactly (2027-01-01 inspection).

const SECURITY_HEADERS = {
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Content-Security-Policy': "default-src 'self'; script-src 'self' https://www.googletagmanager.com https://www.clarity.ms https://static.cloudflareinsights.com; connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://*.clarity.ms https://static.cloudflareinsights.com https://cloudflareinsights.com; img-src 'self' data: https://www.google-analytics.com https://www.googletagmanager.com https://*.clarity.ms; style-src 'self' 'unsafe-inline'; font-src 'self' data:; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function json(status, obj, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS, ...extra },
  });
}

function html(status, body, extra = {}) {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
      ...extra,
    },
  });
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function readFields(request, limit) {
  const buf = await request.arrayBuffer();
  if (buf.byteLength > limit) throw Object.assign(new Error('too large'), { status: 413 });
  const raw = new TextDecoder().decode(buf);
  if ((request.headers.get('content-type') || '').includes('application/json')) {
    try { return JSON.parse(raw); } catch { throw Object.assign(new Error('invalid JSON'), { status: 400 }); }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

function timingSafeEqual(a, b) {
  const ea = new TextEncoder().encode(String(a));
  const eb = new TextEncoder().encode(String(b));
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

async function hmacHex(secret, data) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function b64urlEncode(s) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function b64urlDecode(s) {
  const pad = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(pad + '='.repeat((4 - (pad.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

function sessionSecret(env) {
  return env.DM_ADMIN_SESSION_SECRET || env.DM_ADMIN_PASSWORD || '';
}

async function makeSession(env) {
  const payload = b64urlEncode(JSON.stringify({ exp: Date.now() + 7 * 24 * 3600 * 1000, csrf: crypto.randomUUID() }));
  const sig = await hmacHex(sessionSecret(env), payload);
  return { cookie: `${payload}.${sig}`, csrf: JSON.parse(b64urlDecode(payload)).csrf };
}

async function readSession(request, env) {
  if (!sessionSecret(env)) return null;
  const cookie = request.headers.get('cookie') || '';
  const m = cookie.match(/(?:^|;\s*)dm_admin=([^;]+)/);
  if (!m) return null;
  const [payload, sig] = m[1].split('.');
  if (!payload || !sig) return null;
  const expected = await hmacHex(sessionSecret(env), payload);
  if (!timingSafeEqual(sig, expected)) return null;
  try {
    const data = JSON.parse(b64urlDecode(payload));
    if (!data.exp || data.exp < Date.now()) return null;
    return data;
  } catch { return null; }
}

function sameOrigin(request, url) {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try { return new URL(origin).host === url.host; } catch { return false; }
}

async function notifyTelegram(env, ctx, sub) {
  const token = env.TG_BOT_TOKEN;
  const chats = (env.TG_CHAT_IDS || '').split(',').map((i) => i.trim()).filter(Boolean);
  if (!token || chats.length === 0) return;
  const contactLabel = sub.contactType === 'mobile' ? 'موبایل' : 'ایمیل';
  const text = 'درخواست تماس جدید در دادمور\nنام: ' + sub.name + '\n' + contactLabel + ': ' + (sub.contact || sub.email || '') + '\nخدمت: ' + sub.service + '\n\n' + sub.message;
  const jobs = chats.map((chat) =>
    fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text }),
    }).catch(() => {})
  );
  ctx.waitUntil(Promise.all(jobs));
}

const ADMIN_STYLE = `body{font-family:system-ui,sans-serif;background:#0b0a14;color:#eee;direction:rtl;margin:0;padding:24px}
.card{background:#17142a;border:1px solid #2c2750;border-radius:12px;padding:16px;margin:12px 0}
.card.new{border-color:#00e676}.meta{display:flex;gap:16px;flex-wrap:wrap;color:#bdb6e8}
input,button{padding:10px 14px;border-radius:8px;border:1px solid #2c2750;background:#17142a;color:#eee;margin:4px}
button{cursor:pointer}form{display:inline}`;

function loginPage(msg) {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ورود مدیر دادمور</title><style>${ADMIN_STYLE}</style></head>
<body><h1>ورود مدیر دادمور</h1>${msg ? `<p>${esc(msg)}</p>` : ''}
<form method="post" action="/admin/login">
<input name="user" placeholder="نام کاربری" autocomplete="username" required>
<input name="pass" type="password" placeholder="رمز عبور" autocomplete="current-password" required>
<button type="submit">ورود</button></form></body></html>`;
}

function disabledPage() {
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>پنل مدیر دادمور</title><style>${ADMIN_STYLE}</style></head>
<body><h1>پنل مدیر دادمور</h1><p>ورود مدیر هنوز فعال نشده است. متغیرهای DM_ADMIN_USER و DM_ADMIN_PASSWORD در تنظیمات Cloudflare Pages ست نشده‌اند.</p></body></html>`;
}

const STATUS = { new: 'جدید', seen: 'دیده شده', replied: 'پاسخ داده شده' };

async function inboxPage(env, csrf) {
  const { results } = await env.DB.prepare(
    'SELECT id, ts, name, email, contact, contact_type, service, message, channel, status FROM submissions ORDER BY ts DESC LIMIT 200'
  ).all();
  const cards = results.map((s) => `<article class="card${s.status === 'new' ? ' new' : ''}">
<div class="meta"><strong>${esc(s.name)}</strong><span>${esc(s.contact || s.email || '')}</span><span>${esc(s.service)}</span><span>${esc(STATUS[s.status] || s.status)}</span><span dir="ltr">${esc(s.ts)}</span>${s.channel ? `<span>پاسخ از راه: ${esc(s.channel)}</span>` : ''}</div>
<p>${esc(s.message)}</p>
<form method="post" action="/admin/update"><input type="hidden" name="csrf" value="${esc(csrf)}"><input type="hidden" name="id" value="${esc(s.id)}">
<button name="status" value="seen">دیده شد</button><button name="status" value="replied">پاسخ داده شد</button><button name="status" value="delete">حذف</button></form>
</article>`).join('');
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>صندوق پیام دادمور</title><style>${ADMIN_STYLE}</style></head>
<body><h1>صندوق پیام دادمور (${results.length})</h1>
<form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="${esc(csrf)}"><button>خروج</button></form>
${cards || '<p>پیامی نیست.</p>'}</body></html>`;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;

    // Legacy WordPress ?p=<digits> -> 410 Gone (nginx parity)
    const p = url.searchParams.get('p');
    if (p !== null && /^\d+$/.test(p)) {
      return new Response('Gone', { status: 410, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', ...SECURITY_HEADERS } });
    }

    // www -> apex (after custom domain attach; harmless on pages.dev)
    if (url.hostname === 'www.dadmor.com') {
      url.hostname = 'dadmor.com';
      return Response.redirect(url.toString(), 301);
    }

    // Journal + خدمات redirects (also in _redirects; worker guarantees precedence over prerendered pages)
    let m;
    if ((m = path.match(/^\/journal(\/.*)?$/))) return Response.redirect(new URL('/articles' + (m[1] || '/'), url).toString(), 301);
    if ((m = path.match(/^\/en\/journal(\/.*)?$/))) return Response.redirect(new URL('/en/articles' + (m[1] || '/'), url).toString(), 301);
    if (path === '/خدمات' || path === '/خدمات/' || path === '/%D8%AE%D8%AF%D9%85%D8%A7%D8%AA' || path === '/%D8%AE%D8%AF%D9%85%D8%A7%D8%AA/') {
      return Response.redirect(new URL('/services/', url).toString(), 301);
    }

    if (path === '/api/health' && request.method === 'GET') {
      let db = 'unbound';
      if (env.DB) {
        try { await env.DB.prepare('SELECT 1').first(); db = 'ok'; } catch { db = 'error'; }
      }
      return json(db === 'ok' ? 200 : 503, { ok: db === 'ok', db });
    }

    if (path === '/api/contact') {
      if (request.method !== 'POST') return json(405, { ok: false, error: 'method' });
      let fields;
      try { fields = await readFields(request, 64 * 1024); }
      catch (e) { return json(e.status || 400, { ok: false, error: 'invalid' }); }
      if (fields['bot-field']) return json(200, { ok: true });
      const name = String(fields.name || '').trim();
      const email = String(fields.email || '').trim();
      const contact = String(fields.contact || email).trim();
      const isEmailContact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact);
      const isMobileContact = /^\+?[\d\s().-]{7,20}$/.test(contact) && (contact.match(/\d/g)?.length || 0) >= 7;
      const service = String(fields.service || '').trim();
      const message = String(fields.message || '').trim();
      if (!name || !service || !message || (!isEmailContact && !isMobileContact)) return json(400, { ok: false, error: 'invalid' });
      const contactType = isEmailContact ? 'email' : 'mobile';
      const sub = {
        id: crypto.randomUUID(), ts: new Date().toISOString(), name,
        email: isEmailContact ? contact : '', contact, contactType, service, message,
        channel: String(fields.channel || '').trim(), status: 'new',
      };
      if (!env.DB) return json(503, { ok: false, error: 'db_unbound' });
      await env.DB.prepare(
        'INSERT INTO submissions (id, ts, name, email, contact, contact_type, service, message, channel, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(sub.id, sub.ts, sub.name, sub.email, sub.contact, sub.contactType, sub.service, sub.message, sub.channel, sub.status).run();
      await notifyTelegram(env, ctx, sub);
      return json(200, { ok: true });
    }

    // Inbox API, secret header only
    if (path === '/admin/api/submissions' && request.method === 'GET') {
      if (!env.ADMIN_API_SECRET) return json(503, { ok: false, error: 'admin_api_disabled' });
      if (!timingSafeEqual(request.headers.get('x-admin-secret') || '', env.ADMIN_API_SECRET)) return json(401, { ok: false, error: 'unauthorized' });
      const { results } = await env.DB.prepare(
        'SELECT id, ts, name, email, contact, contact_type, service, message, channel, status FROM submissions ORDER BY ts DESC LIMIT 200'
      ).all();
      return json(200, { ok: true, submissions: results });
    }

    if (path === '/admin' || path === '/admin/' || path.startsWith('/admin/')) {
      const adminConfigured = Boolean(env.DM_ADMIN_USER && env.DM_ADMIN_PASSWORD);
      if (path === '/admin/' && request.method === 'GET') {
        return new Response(null, { status: 308, headers: { Location: '/admin', 'Cache-Control': 'no-store' } });
      }
      if (!adminConfigured) return html(503, disabledPage());
      if (path === '/admin/login' && request.method === 'POST') {
        if (!sameOrigin(request, url)) return html(403, loginPage('درخواست معتبر نیست.'));
        let fields;
        try { fields = await readFields(request, 64 * 1024); } catch { return html(400, loginPage('درخواست معتبر نیست.')); }
        const userOk = timingSafeEqual(String(fields.user || ''), env.DM_ADMIN_USER);
        const passOk = timingSafeEqual(String(fields.pass || ''), env.DM_ADMIN_PASSWORD);
        if (userOk && passOk) {
          const { cookie } = await makeSession(env);
          const secure = url.protocol === 'https:' ? '; Secure' : '';
          return new Response(null, {
            status: 303,
            headers: { Location: '/admin', 'Cache-Control': 'no-store', 'Set-Cookie': `dm_admin=${cookie}; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=604800${secure}` },
          });
        }
        return html(401, loginPage('نام کاربری یا رمز عبور اشتباه است.'));
      }
      const session = await readSession(request, env);
      if (path === '/admin' && request.method === 'GET') {
        if (!session) return html(200, loginPage(''));
        return html(200, await inboxPage(env, session.csrf));
      }
      if (path === '/admin/logout' && request.method === 'POST') {
        if (!session || !sameOrigin(request, url)) return html(403, loginPage('درخواست معتبر نیست.'));
        const fields = await readFields(request, 64 * 1024).catch(() => ({}));
        if (!timingSafeEqual(String(fields.csrf || ''), session.csrf)) return html(403, loginPage('درخواست معتبر نیست.'));
        return new Response(null, {
          status: 303,
          headers: { Location: '/admin', 'Cache-Control': 'no-store', 'Set-Cookie': 'dm_admin=; HttpOnly; SameSite=Strict; Path=/admin; Max-Age=0' },
        });
      }
      if (path === '/admin/update' && request.method === 'POST') {
        if (!session || !sameOrigin(request, url)) return html(403, loginPage('درخواست معتبر نیست.'));
        const fields = await readFields(request, 64 * 1024).catch(() => ({}));
        if (!timingSafeEqual(String(fields.csrf || ''), session.csrf)) return html(403, loginPage('درخواست معتبر نیست.'));
        const id = String(fields.id || '');
        const status = String(fields.status || '');
        if (status === 'delete') await env.DB.prepare('DELETE FROM submissions WHERE id = ?').bind(id).run();
        else if (STATUS[status]) await env.DB.prepare('UPDATE submissions SET status = ? WHERE id = ?').bind(status, id).run();
        else return html(400, loginPage('درخواست معتبر نیست.'));
        return new Response(null, { status: 303, headers: { Location: '/admin', 'Cache-Control': 'no-store' } });
      }
      return json(404, { ok: false, error: 'not_found' });
    }

    // Static passthrough; mirror _headers rules in case advanced mode skips them
    const res = await env.ASSETS.fetch(request);
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) headers.set(k, v);
    const ct = headers.get('content-type') || '';
    if (/^\/assets\//.test(path)) headers.set('Cache-Control', 'public, max-age=31536000, immutable');
    else if (/^\/(fonts|img|covers)\//.test(path)) headers.set('Cache-Control', 'public, max-age=31536000, must-revalidate');
    else if (/^\/samples\//.test(path)) headers.set('Cache-Control', 'public, max-age=604800, must-revalidate');
    else if (ct.includes('text/html') || /\.(xml|txt)$/.test(path)) headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  },
};
