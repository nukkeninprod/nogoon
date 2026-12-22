// Nogoon CRM: who bought, and where each customer stands in the review
// follow-up. Served at /crm by api/crm.js.
//
// Access: sign-in by e-mail link only, for the addresses listed in
// CRM_ALLOWED_EMAILS (comma separated). With that variable empty nobody can
// sign in. A link works once, for 15 minutes; the session lives in Redis and is
// dropped the moment its address leaves the list.
//
// Data: customers are read from Stripe (paid, live software orders) and kept
// in one Redis hash; the follow-up state (status, notes) is kept in another, so
// a sync never overwrites what a person typed.
//
// Sending: a signed-in person can e-mail one customer at a time from here. The
// message leaves as Bruce, replies go to the support mailbox, and a 1x1 image
// in it tells us when it was opened. That image is the only part of the CRM
// that answers without a session, and it only ever returns the same picture.

import crypto from 'node:crypto';
import { page } from './crm-page.js';

// 'support' = an open support case: the customer can still be written to, but
// no review is asked for until the case is resolved.
export const STATUSES = ['new', 'contacted', 'follow_up', 'replied', 'reviewed', 'support', 'closed'];
export const LINK_TTL = 15 * 60;            // seconds
export const SESSION_TTL = 14 * 86400;      // seconds
export const COOKIE = '__Secure-nogoon_crm';
const SYNC_EVERY = 5 * 60 * 1000;           // ms
const SYNC_OVERLAP = 3 * 86400;             // seconds: a session can be paid long after it was created
const MAX_BODY = 16 * 1024;
const MAX_NOTES = 4000;
const MAX_SUBJECT = 150;
const MAX_TEXT = 5000;
const MAX_MESSAGES = 20;                    // kept per customer
const MAX_OPENS = 50;                       // counted per message
const HOST = 'nogoon.io';
/** The mailbox messages are sent from, replies go to, and copies land in. */
export const MAILBOX = 'support@nogoon.io';

const K = {
  customers: 'nogoon:crm:customers',
  state: 'nogoon:crm:state',
  log: 'nogoon:crm:log',
  sync: 'nogoon:crm:sync',
  px: 'nogoon:crm:px',        // open-tracking token → times opened
  pxat: 'nogoon:crm:pxat',    // open-tracking token → first time opened
  sending: (id) => `nogoon:crm:sending:${id}`,
  link: (h) => `nogoon:crm:link:${h}`,
  sess: (h) => `nogoon:crm:sess:${h}`,
  rate: (name, who) => `nogoon:crm:rate:${name}:${who}`,
};

// The first message offers help and asks for nothing. A review is only asked
// for once the customer has answered, and a quote only after that.
export const TEMPLATES = [
  {
    id: 'first',
    label: '1. First message',
    subject: 'Quick question',
    body: [
      'Hi,',
      '',
      'Bruce from Nogoon here. Is the blocker working well for you so far?',
      "If something is off, tell me and I'll fix it.",
      '',
      'Bruce',
    ].join('\n'),
  },
  {
    id: 'nudge',
    label: '2. One reminder (no reply)',
    subject: 'Re: Quick question',
    body: [
      'Hi,',
      '',
      'Just bringing this back up once in case it got buried: is the blocker working well for you so far?',
      '',
      "If you'd rather not answer, no worries at all, I won't write again.",
      '',
      'Bruce',
    ].join('\n'),
  },
  {
    id: 'story',
    label: '3. Ask what changed (after "all good")',
    subject: 'Re: Quick question',
    body: [
      'Glad to hear it, thanks for telling me.',
      '',
      'One thing I am curious about: what has changed for you since you installed it? One honest line is plenty.',
      '',
      'Bruce',
    ].join('\n'),
  },
  {
    id: 'quote',
    label: '4. Ask to quote them (after their answer)',
    subject: 'Re: Quick question',
    body: [
      'Thanks, that means a lot.',
      '',
      'Would it be OK if I shared that line on our site? Fully anonymous: no name, no e-mail, just "Verified buyer".',
      '',
      'A simple yes or no is fine.',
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

/** Only software customers belong in the blocker review follow-up. */
export function foldSession(map, s) {
  if (s?.metadata?.kind === 'setup_session') return null;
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

const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const escapeHtml = (s) => s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

/** The HTML version of a plain-text message, with the open-tracking image when a URL is given. */
export function messageHtml(text, pixel) {
  const paragraphs = text.replace(/\r\n?/g, '\n').trim().split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${escapeHtml(p).replace(/\n/g, '<br>')}</p>`).join('\n');
  const img = pixel ? `<img src="${escapeHtml(pixel)}" width="1" height="1" alt="" style="display:block;border:0;width:1px;height:1px">` : '';
  return `<!doctype html><html><body style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.5;color:#111">\n${paragraphs}\n${img}</body></html>`;
}

// What the page gets about a sent message. The tracking token stays here.
function messageView(m, px, pxat) {
  return {
    at: m.at || null,
    subject: typeof m.subject === 'string' ? m.subject : '',
    by: m.by || '',
    opens: Math.max(0, Number(px[m.px]) || 0),
    openedAt: Number(pxat[m.px]) || null,
  };
}

// Dates picked in the calendar stay on the same day in every time zone.
function validDate(value) {
  if (typeof value !== 'string' || !/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(value);
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

function finishFollowUp(state, at) {
  state.status = 'contacted';
  state.followedUpAt = at;
  delete state.followUpDate;
}

function view(c, st, px = {}, pxat = {}) {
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
    followUpDate: st?.status === 'follow_up' ? st.followUpDate || null : null,
    followedUpAt: st?.followedUpAt || null,
    messages: (Array.isArray(st?.messages) ? st.messages : []).map((m) => messageView(m, px, pxat)),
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

// The open-tracking image. Mail services fetch it from their own servers, so it
// must be loadable from anywhere and never cached.
function sendGif(res) {
  res.statusCode = 200;
  const headers = {
    'Content-Type': 'image/gif',
    'Content-Length': String(GIF.length),
    'Cache-Control': 'no-store, no-cache, must-revalidate, private, max-age=0',
    'X-Robots-Tag': 'noindex, nofollow, noarchive',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'cross-origin',
  };
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(GIF);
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

// ── Assistant keys ──────────────────────────────────────────────────────
// CRM_AGENT_KEYS holds "name:key" pairs separated by commas, one per
// assistant (for example "claude:...,chatgpt:..."). A key replaces the
// sign-in for three things only: reading the list, changing a status and
// writing notes. It can never send an e-mail. Removing a pair from the
// variable revokes that assistant at the next deploy.
const AGENT_NAME_RE = /^[a-z0-9][a-z0-9-]{1,19}$/;
const AGENT_KEY_RE = /^[A-Za-z0-9_-]{40,128}$/;
const AGENT_ACTIONS = new Set(['GET list', 'GET me', 'POST update']);

export function agentKeys(env) {
  const out = new Map();
  for (const pair of String(env.CRM_AGENT_KEYS || '').split(',')) {
    const i = pair.indexOf(':');
    if (i < 1) continue;
    const name = pair.slice(0, i).trim().toLowerCase();
    const key = pair.slice(i + 1).trim();
    // A short or malformed key is ignored rather than accepted.
    if (AGENT_NAME_RE.test(name) && AGENT_KEY_RE.test(key)) out.set(name, key);
  }
  return out;
}

function bearer(req) {
  const m = /^Bearer ([A-Za-z0-9_-]{1,200})$/.exec(String(req.headers.authorization || ''));
  return m ? m[1] : '';
}

function agentFor(key, env) {
  if (!AGENT_KEY_RE.test(key)) return null;
  const given = crypto.createHash('sha256').update(key).digest();
  let found = null;
  // Compare against every key, in constant time, so timing says nothing.
  for (const [name, k] of agentKeys(env)) {
    const want = crypto.createHash('sha256').update(k).digest();
    if (crypto.timingSafeEqual(given, want)) found = name;
  }
  return found ? { email: `agent:${found}`, agent: found } : null;
}

/**
 * Builds the request handler. Everything it talks to is passed in, so the
 * tests and the local preview run it with stand-ins.
 *   redis: an @upstash/redis client (or null when it is not configured)
 *   stripe: a Stripe client
 *   sendEmail({ to, link }): sends the sign-in link
 *   sendMessage({ to, subject, text, html, key }): sends one message to a
 *     customer and returns the mail service's id for it. Without it, the CRM
 *     cannot send and says so.
 */
export function createCrm({ redis, stripe, sendEmail, sendMessage, env = process.env, now = () => Date.now(), randomToken = () => crypto.randomBytes(32).toString('base64url') }) {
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

  async function opens() {
    const [px, pxat] = await Promise.all([redis.hgetall(K.px), redis.hgetall(K.pxat)]);
    return [px || {}, pxat || {}];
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

    const ipKey = sha(String(req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown').trim()).slice(0, 16);

    // ── Opened? ────────────────────────────────────────────────────────────
    // Fetched by the customer's mail app, so there is no session here. It
    // counts an open for a token we issued and answers with the same picture
    // whatever was asked, so it tells a stranger nothing.
    if (action === 'px') {
      const t = url.searchParams.get('t') || '';
      try {
        if (redis && method === 'GET' && TOKEN_RE.test(t) && !(await limited('px', ipKey, 60, 900))) {
          const n = await redis.hget(K.px, t);
          if (n != null && Number(n) < MAX_OPENS) {
            await redis.hincrby(K.px, t, 1);
            await redis.hsetnx(K.pxat, t, now());
          }
        }
      } catch (e) {
        console.error('[crm] open not counted:', e.message);
      }
      return sendGif(res);
    }

    if (!redis) return send(res, 503, { error: 'unavailable' });

    // An assistant key, when one is presented. A wrong key is counted per
    // address, so guessing is slow.
    let agent = null;
    const presented = bearer(req) || (req.headers.authorization ? 'x' : '');
    if (presented) {
      if (await limited('agentbad', ipKey, 10, 900)) return send(res, 429, { error: 'slow_down' });
      agent = agentFor(presented, env);
      if (!agent) return send(res, 401, { error: 'bad_key' });
      await redis.del(K.rate('agentbad', ipKey)).catch(() => {});
      // A browser always sends Origin on a POST; a key must never be used
      // from a web page, so a request that carries both is refused.
      if (req.headers.origin !== undefined || req.headers.cookie) return send(res, 403, { error: 'forbidden' });
      if (!AGENT_ACTIONS.has(`${method} ${action}`)) return send(res, 403, { error: 'agent_scope' });
      if (await limited('agent', agent.agent, 300, 900)) return send(res, 429, { error: 'slow_down' });
    }

    let body = {};
    if (method === 'POST') {
      // Cross-site protection on top of the SameSite cookie: a page on another
      // site can send neither this header nor this origin.
      if (req.headers['x-nogoon-crm'] !== '1' || (!agent && req.headers.origin !== origin)) return send(res, 403, { error: 'forbidden' });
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
      const me = agent || await session(req);
      if (!me) return send(res, 401, { error: 'signed_out' });

      if (action === 'me' && method === 'GET') return send(res, 200, { email: me.email });

      if (action === 'logout' && method === 'POST') {
        await redis.del(me.key);
        await log(me.email, 'signed_out');
        return send(res, 200, { ok: true }, { 'Set-Cookie': `${COOKIE}=; Path=/api/crm; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
      }

      if ((action === 'list' && method === 'GET') || (action === 'sync' && method === 'POST')) {
        const sync = await syncCustomers({ redis, stripe, now: now(), force: action === 'sync' });
        const [map, rawState, [px, pxat]] = await Promise.all([readCustomers(redis), redis.hgetall(K.state), opens()]);
        const customers = Object.values(map)
          .map((c) => view(c, obj((rawState || {})[c.id]), px, pxat))
          .sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
        return send(res, 200, { me: me.email, customers, statuses: STATUSES, templates: TEMPLATES, sync, canSend: Boolean(sendMessage), mailbox: MAILBOX });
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
          if (body.status === 'contacted' && !prev.contactedAt) next.contactedAt = now();
          next.status = body.status;
          if (next.status !== 'follow_up') delete next.followUpDate;
        }
        if (next.status === 'follow_up') {
          if (prev.followedUpAt || ['closed', 'support', 'replied', 'reviewed'].includes(prev.status)) {
            return send(res, 409, { error: 'follow_up_unavailable' });
          }
          // The page supplies the user's local date. A status-only API edit uses UTC.
          if (body.followUpDate !== undefined) next.followUpDate = body.followUpDate;
          else if (!next.followUpDate) {
            const due = prev.contactedAt ? prev.contactedAt + 4 * 86400000 : now();
            next.followUpDate = new Date(due).toISOString().slice(0, 10);
          }
          if (!validDate(next.followUpDate)) return send(res, 400, { error: 'bad_follow_up_date' });
        } else if (body.followUpDate !== undefined) {
          return send(res, 400, { error: 'bad_follow_up_date' });
        }
        if (body.followUpSent === true) {
          // A stale tab must not put a reply or a support case back in the queue.
          if (!['contacted', 'follow_up'].includes(prev.status) || prev.followedUpAt || body.status !== undefined) {
            return send(res, 409, { error: 'follow_up_unavailable' });
          }
          finishFollowUp(next, now());
        }
        if (body.notes !== undefined) {
          if (typeof body.notes !== 'string' || body.notes.length > MAX_NOTES) return send(res, 400, { error: 'bad_notes' });
          next.notes = body.notes;
        }
        next.updatedAt = now();
        next.updatedBy = me.email;
        await redis.hset(K.state, { [id]: JSON.stringify(next) });
        const detail = { id };
        if (body.status !== undefined || body.followUpSent === true) detail.status = next.status;
        if (body.notes !== undefined) detail.notes = true;
        if (body.followUpDate !== undefined) detail.followUpDate = next.followUpDate;
        if (body.followUpSent === true) detail.followUpSent = true;
        await log(me.email, 'updated', detail);
        return send(res, 200, { ok: true, customer: view(customer, next, ...(await opens())) });
      }

      // ── Send one message ─────────────────────────────────────────────────
      if (action === 'send' && method === 'POST') {
        if (!sendMessage) return send(res, 503, { error: 'sending_off' });
        const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
        const text = typeof body.text === 'string' ? body.text.replace(/\r\n?/g, '\n').trim() : '';
        if (!subject || subject.length > MAX_SUBJECT || /[\r\n]/.test(subject)) return send(res, 400, { error: 'bad_subject' });
        if (!text || text.length > MAX_TEXT) return send(res, 400, { error: 'bad_text' });
        // A template still carrying its blank must not reach a customer.
        if (/\[review link\]/i.test(text)) return send(res, 400, { error: 'placeholder' });
        const who = sha(me.email).slice(0, 16);

        // A test goes to the person signed in, and changes nothing.
        if (body.test === true) {
          if (await limited('test', who, 10, 3600)) return send(res, 429, { error: 'slow_down' });
          try {
            await sendMessage({ to: me.email, subject: `[Test] ${subject}`, text, html: messageHtml(text) });
          } catch (e) {
            console.error('[crm] test message failed:', e.message);
            return send(res, 502, { error: 'send_failed' });
          }
          await log(me.email, 'test_sent');
          return send(res, 200, { ok: true, test: true, to: me.email });
        }

        const id = typeof body.id === 'string' ? body.id : '';
        if (!/^c_[0-9a-f]{16}$/.test(id)) return send(res, 400, { error: 'bad_id' });
        const customer = obj(await redis.hget(K.customers, id));
        if (!customer) return send(res, 404, { error: 'unknown_customer' });
        const prev = obj(await redis.hget(K.state, id)) || {};
        if (prev.status === 'closed') return send(res, 409, { error: 'do_not_contact' });
        if (body.reminder === true && (!['contacted', 'follow_up'].includes(prev.status) || prev.followedUpAt)) {
          return send(res, 409, { error: 'follow_up_unavailable' });
        }
        if (await limited('send', who, 30, 3600)) return send(res, 429, { error: 'slow_down' });
        // One message per customer per minute: a double click sends once.
        if (!(await redis.set(K.sending(id), '1', { nx: true, ex: 60 }))) return send(res, 409, { error: 'just_sent' });

        const token = randomToken();
        await redis.hset(K.px, { [token]: 0 });
        let mailId = '';
        try {
          mailId = await sendMessage({
            to: customer.email, subject, text,
            html: messageHtml(text, `${origin}/api/crm?a=px&t=${token}`),
            key: 'crm-' + sha(token).slice(0, 32),
          });
        } catch (e) {
          console.error('[crm] message failed:', e.message);
          await redis.hdel(K.px, token);
          await redis.del(K.sending(id));
          return send(res, 502, { error: 'send_failed' });
        }

        const next = { ...prev };
        next.messages = [...(Array.isArray(prev.messages) ? prev.messages : []), { px: token, at: now(), subject, by: me.email, id: typeof mailId === 'string' ? mailId : '' }].slice(-MAX_MESSAGES);
        if (!prev.status || prev.status === 'new') next.status = 'contacted';
        if (body.reminder === true) finishFollowUp(next, now());
        if (!prev.contactedAt || !prev.status || prev.status === 'new') next.contactedAt = now();
        next.updatedAt = now();
        next.updatedBy = me.email;
        await redis.hset(K.state, { [id]: JSON.stringify(next) });
        await log(me.email, 'sent', { id });

        // A copy for the mailbox the reply will arrive in, without the image
        // so reading it there is not counted as the customer opening it.
        try {
          const copy = `Sent from the CRM to ${customer.email} by ${me.email}.\n\n${text}`;
          await sendMessage({ to: MAILBOX, subject: `Sent: ${subject}`, text: copy, html: messageHtml(copy) });
        } catch (e) {
          console.error('[crm] copy failed:', e.message);
        }
        return send(res, 200, { ok: true, customer: view(customer, next, ...(await opens())) });
      }

      return send(res, 404, { error: 'not_found' });
    } catch (e) {
      console.error('[crm]', action, e.message);
      return send(res, 500, { error: 'server' });
    }
  };
}
