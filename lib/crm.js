// Nogoon CRM: who bought, and where each customer stands in the review
// follow-up. Served at /crm by api/crm.js.
//
// Access: sign-in by e-mail link only, for the addresses listed in
// CRM_ALLOWED_EMAILS (comma separated). With that variable empty nobody can
// sign in. A link works once, for 15 minutes; the session lives in Redis and is
// dropped the moment its address leaves the list.
//
// Data: customers are read from Stripe (paid, live Checkout sessions) and kept
// in one Redis hash; the follow-up state (status, notes) is kept in another, so
// a sync never overwrites what a person typed.

import crypto from 'node:crypto';
import { page } from './crm-page.js';

export const STATUSES = ['new', 'contacted', 'replied', 'reviewed', 'closed'];
export const LINK_TTL = 15 * 60;            // seconds
export const SESSION_TTL = 14 * 86400;      // seconds
export const COOKIE = '__Secure-nogoon_crm';
const SYNC_EVERY = 5 * 60 * 1000;           // ms
const SYNC_OVERLAP = 3 * 86400;             // seconds: a session can be paid long after it was created
const MAX_BODY = 16 * 1024;
const MAX_NOTES = 4000;
const HOST = 'nogoon.io';

const K = {
  customers: 'nogoon:crm:customers',
  state: 'nogoon:crm:state',
  log: 'nogoon:crm:log',
  sync: 'nogoon:crm:sync',
  link: (h) => `nogoon:crm:link:${h}`,
  sess: (h) => `nogoon:crm:sess:${h}`,
  rate: (name, who) => `nogoon:crm:rate:${name}:${who}`,
};

export const TEMPLATES = [
  {
    id: 'first',
    label: 'First message',
    subject: 'Quick question about your purchase',
    body: [
      'Hi,',
      '',
      "I'm Bruce from Nogoon. You got Nogoon a little while ago and I wanted to check in personally.",
      '',
      'Two quick questions, if you have a minute:',
      '1. What made you decide to get it?',
      '2. Is it doing its job for you so far?',
      '',
      "Just hit reply, a line or two is plenty. And if anything isn't working, tell me and I'll sort it out.",
      '',
      'Thanks,',
      'Bruce',
    ].join('\n'),
  },
  {
    id: 'nudge',
    label: 'One reminder (no reply)',
    subject: 'Re: Quick question about your purchase',
    body: [
      'Hi,',
      '',
      "Just bringing this back up once in case it got buried. I'd really like to hear how Nogoon is going for you, good or bad.",
      '',
      "If you'd rather not answer, no worries at all, I won't write again.",
      '',
      'Bruce',
    ].join('\n'),
  },
  {
    id: 'share',
    label: 'Ask to share (after a reply)',
    subject: 'Re: Quick question about your purchase',
    body: [
      'Hi,',
      '',
      'Thanks a lot for taking the time to answer, it helps more than you think.',
      '',
      'Would you be OK with me quoting what you wrote on our site? No name on it, or just a first name or nickname, whichever you prefer.',
      '',
      "And if you're up for it, a short public review here would help other people find Nogoon: [review link]",
      '',
      'Either way, thank you.',
      '',
      'Bruce',
    ].join('\n'),
  },
];

export const sha = (s) => crypto.createHash('sha256').update(String(s)).digest('hex');
export const normEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
export const customerId = (email) => 'c_' + sha(normEmail(email)).slice(0, 16);
const EMAIL_RE = /^[^@\s,<>"]+@[^@\s,<>"]+\.[^@\s,<>"]+$/;

export function allowedEmails(env) {
  return new Set(String(env.CRM_ALLOWED_EMAILS || '').split(',').map(normEmail).filter((e) => EMAIL_RE.test(e)));
}

// Upstash returns stored JSON already parsed; other clients return the string.
function obj(v) {
  if (v == null) return null;
  if (typeof v !== 'string') return v;
  try { return JSON.parse(v); } catch { return null; }
}

/** Adds one paid, live Checkout session to the customer map. Returns the id it changed, or null. */
export function foldSession(map, s) {
  const email = normEmail(s?.customer_details?.email);
  if (!EMAIL_RE.test(email) || s.payment_status !== 'paid' || s.livemode === false) return null;
  const id = customerId(email);
  const c = map[id] || { id, email, purchases: [] };
  if (c.purchases.some((p) => p.session === s.id)) return null;
  c.purchases.push({
    session: s.id,
    at: (s.created || 0) * 1000,
    amount: Number.isFinite(s.amount_total) ? s.amount_total : null,
    currency: typeof s.currency === 'string' ? s.currency : '',
    platform: s.metadata?.platform === 'win' ? 'win' : '',
    country: /^[A-Z]{2}$/.test(s.metadata?.country || '') ? s.metadata.country : (s.customer_details?.address?.country || ''),
  });
  c.purchases.sort((a, b) => a.at - b.at);
  map[id] = c;
  return id;
}

async function readCustomers(redis) {
  const raw = (await redis.hgetall(K.customers)) || {};
  const map = {};
  for (const [id, v] of Object.entries(raw)) {
    const c = obj(v);
    if (c && c.email) map[id] = c;
  }
  return map;
}

export async function syncCustomers({ redis, stripe, now, force }) {
  const meta = obj(await redis.get(K.sync)) || {};
  if (!force && meta.at && now - meta.at < SYNC_EVERY) return { at: meta.at, error: false };

  const map = await readCustomers(redis);
  const changed = new Set();
  let newest = meta.cursor || 0;
  try {
    const params = { status: 'complete', limit: 100 };
    if (meta.cursor) params.created = { gte: meta.cursor - SYNC_OVERLAP };
    for (let pages = 0; pages < 50; pages++) {
      const res = await stripe.checkout.sessions.list(params);
      for (const s of res.data || []) {
        const id = foldSession(map, s);
        if (id) changed.add(id);
        if (s.created > newest) newest = s.created;
      }
      if (!res.has_more || !res.data?.length) break;
      params.starting_after = res.data[res.data.length - 1].id;
    }
  } catch (e) {
    console.error('[crm] Stripe sync failed:', e.message);
    return { at: meta.at || null, error: true };
  }

  if (changed.size) {
    const patch = {};
    for (const id of changed) patch[id] = JSON.stringify(map[id]);
    await redis.hset(K.customers, patch);
  }
  await redis.set(K.sync, JSON.stringify({ at: now, cursor: newest }));
  return { at: now, error: false, added: changed.size };
}

function view(c, st) {
  const paid = c.purchases.filter((p) => p.amount != null);
  const last = c.purchases[c.purchases.length - 1] || {};
  return {
    id: c.id,
    email: c.email,
    firstAt: c.purchases[0]?.at || null,
    lastAt: last.at || null,
    purchases: c.purchases.length,
    amount: paid.reduce((n, p) => n + p.amount, 0),
    currency: last.currency || '',
    platform: c.purchases.some((p) => p.platform === 'win') ? 'win' : '',
    country: last.country || '',
    status: STATUSES.includes(st?.status) ? st.status : 'new',
    notes: typeof st?.notes === 'string' ? st.notes : '',
    contactedAt: st?.contactedAt || null,
    updatedAt: st?.updatedAt || null,
    updatedBy: st?.updatedBy || '',
  };
}

function send(res, code, body, extra = {}) {
  const isHtml = typeof body === 'string';
  res.statusCode = code;
  const headers = {
    'Content-Type': isHtml ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
    'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    ...extra,
  };
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(isHtml ? body : JSON.stringify(body));
}

async function readBody(req) {
  let raw = req.body;
  if (raw === undefined) {
    raw = await new Promise((resolve, reject) => {
      const chunks = [];
      let size = 0;
      req.on('data', (c) => {
        size += c.length;
        if (size > MAX_BODY) { reject(new Error('too large')); req.destroy?.(); return; }
        chunks.push(c);
      });
      req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      req.on('error', reject);
    });
  }
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');
  if (typeof raw === 'string') {
    if (raw.length > MAX_BODY) throw new Error('too large');
    raw = raw ? JSON.parse(raw) : {};
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('bad body');
  return raw;
}

function cookieValue(req) {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === COOKIE) return part.slice(i + 1).trim();
  }
  return '';
}

const TOKEN_RE = /^[A-Za-z0-9_-]{40,64}$/;

/**
 * Builds the request handler. Everything it talks to is passed in, so the
 * tests and the local preview run it with stand-ins.
 *   redis: an @upstash/redis client (or null when it is not configured)
 *   stripe: a Stripe client
 *   sendEmail({ to, link }): sends the sign-in link
 */
export function createCrm({ redis, stripe, sendEmail, env = process.env, now = () => Date.now(), randomToken = () => crypto.randomBytes(32).toString('base64url') }) {
  const production = Boolean(env.VERCEL_ENV);

  async function limited(name, who, max, windowSec) {
    try {
      const key = K.rate(name, who);
      const n = await redis.incr(key);
      if (n === 1) await redis.expire(key, windowSec);
      return n > max;
    } catch {
      return true; // no counter, no attempt
    }
  }

  async function log(who, action, detail) {
    try {
      await redis.lpush(K.log, JSON.stringify({ t: now(), who, action, ...(detail ? { detail } : {}) }));
      await redis.ltrim(K.log, 0, 499);
    } catch { /* the log never blocks an action */ }
  }

  async function session(req) {
    const sid = cookieValue(req);
    if (!TOKEN_RE.test(sid)) return null;
    const s = obj(await redis.get(K.sess(sha(sid))));
    if (!s?.email || !allowedEmails(env).has(s.email)) return null;
    return { email: s.email, key: K.sess(sha(sid)) };
  }

  return async function handler(req, res) {
    const host = String(req.headers.host || '').toLowerCase();
    // Only the production site answers: previews and the *.vercel.app names do not.
    if (production && (env.VERCEL_ENV !== 'production' || host !== HOST)) return send(res, 404, { error: 'not_found' });
    const origin = production ? `https://${HOST}` : `http://${host}`;

    const url = new URL(req.url || '/', origin);
    const action = url.searchParams.get('a') || '';
    const method = req.method || 'GET';

    if (!action) {
      if (method !== 'GET' && method !== 'HEAD') return send(res, 405, { error: 'method' });
      const nonce = crypto.randomBytes(16).toString('base64');
      return send(res, 200, page(nonce), {
        'Content-Security-Policy': `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
      });
    }

    if (!redis) return send(res, 503, { error: 'unavailable' });
    const ipKey = sha(String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown').trim()).slice(0, 16);

    let body = {};
    if (method === 'POST') {
      // Cross-site protection on top of the SameSite cookie: a page on another
      // site can send neither this header nor this origin.
      if (req.headers['x-nogoon-crm'] !== '1' || req.headers.origin !== origin) return send(res, 403, { error: 'forbidden' });
      if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) return send(res, 415, { error: 'json_only' });
      try { body = await readBody(req); } catch { return send(res, 400, { error: 'bad_request' }); }
    } else if (method !== 'GET') {
      return send(res, 405, { error: 'method' });
    }

    try {
      // ── Sign-in ──────────────────────────────────────────────────────────
      if (action === 'request' && method === 'POST') {
        const email = normEmail(body.email);
        // Same answer whether or not the address is allowed.
        const done = () => send(res, 200, { ok: true });
        if (!EMAIL_RE.test(email) || email.length > 200) return done();
        if (await limited('ip', ipKey, 8, 900)) return done();
        if (!allowedEmails(env).has(email)) return done();
        // At most 3 links per address per 15 minutes, 40 in all per hour. A
        // link already in the inbox keeps working, so this locks nobody out.
        if (await limited('to', sha(email).slice(0, 16), 3, 900)) return done();
        if (await limited('all', 'links', 40, 3600)) return done();

        const token = randomToken();
        await redis.set(K.link(sha(token)), JSON.stringify({ email, at: now() }), { ex: LINK_TTL });
        try {
          // The token sits after the #, so it reaches neither logs nor referrers.
          await sendEmail({ to: email, link: `${origin}/crm#t=${token}` });
          await log(email, 'link_sent');
        } catch (e) {
          console.error('[crm] sign-in e-mail failed:', e.message);
          await redis.del(K.link(sha(token)));
        }
        return done();
      }

      if (action === 'verify' && method === 'POST') {
        if (await limited('verify', ipKey, 20, 900)) return send(res, 429, { error: 'slow_down' });
        const token = typeof body.token === 'string' ? body.token : '';
        if (!TOKEN_RE.test(token)) return send(res, 400, { error: 'invalid_link' });
        const link = obj(await redis.getdel(K.link(sha(token)))); // read and burn in one step
        if (!link?.email || !allowedEmails(env).has(link.email)) return send(res, 400, { error: 'invalid_link' });

        const sid = randomToken();
        await redis.set(K.sess(sha(sid)), JSON.stringify({ email: link.email, at: now() }), { ex: SESSION_TTL });
        await log(link.email, 'signed_in');
        return send(res, 200, { ok: true, email: link.email }, {
          // Path keeps the cookie off the rest of the site (and off the /relay proxy).
          'Set-Cookie': `${COOKIE}=${sid}; Path=/api/crm; Max-Age=${SESSION_TTL}; HttpOnly; Secure; SameSite=Strict`,
        });
      }

      // ── Everything below needs a session ─────────────────────────────────
      const me = await session(req);
      if (!me) return send(res, 401, { error: 'signed_out' });

      if (action === 'me' && method === 'GET') return send(res, 200, { email: me.email });

      if (action === 'logout' && method === 'POST') {
        await redis.del(me.key);
        await log(me.email, 'signed_out');
        return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/api/crm; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
      }

      if ((action === 'list' && method === 'GET') || (action === 'sync' && method === 'POST')) {
        const sync = await syncCustomers({ redis, stripe, now: now(), force: action === 'sync' });
        const [map, rawState] = await Promise.all([readCustomers(redis), redis.hgetall(K.state)]);
        const customers = Object.values(map)
          .map((c) => view(c, obj((rawState || {})[c.id])))
          .sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
        return send(res, 200, { me: me.email, customers, statuses: STATUSES, templates: TEMPLATES, sync });
      }

      if (action === 'update' && method === 'POST') {
        const id = typeof body.id === 'string' ? body.id : '';
        if (!/^c_[0-9a-f]{16}$/.test(id)) return send(res, 400, { error: 'bad_id' });
        const customer = obj(await redis.hget(K.customers, id));
        if (!customer) return send(res, 404, { error: 'unknown_customer' });

        const prev = obj(await redis.hget(K.state, id)) || {};
        const next = { ...prev };
        if (body.status !== undefined) {
          if (!STATUSES.includes(body.status)) return send(res, 400, { error: 'bad_status' });
          if (body.status === 'contacted' && prev.status !== 'contacted') next.contactedAt = now();
          next.status = body.status;
        }
        if (body.notes !== undefined) {
          if (typeof body.notes !== 'string' || body.notes.length > MAX_NOTES) return send(res, 400, { error: 'bad_notes' });
          next.notes = body.notes;
        }
        next.updatedAt = now();
        next.updatedBy = me.email;
        await redis.hset(K.state, { [id]: JSON.stringify(next) });
        await log(me.email, 'updated', { id, ...(body.status !== undefined ? { status: next.status } : {}), ...(body.notes !== undefined ? { notes: true } : {}) });
        return send(res, 200, { ok: true, customer: view(customer, next) });
      }

      return send(res, 404, { error: 'not_found' });
    } catch (e) {
      console.error('[crm]', action, e.message);
      return send(res, 500, { error: 'server' });
    }
  };
}
