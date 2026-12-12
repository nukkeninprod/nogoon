// /api/attr — capture attribution at landing.
//
// Stores UTM / click IDs / referrer in two places:
//   - a first-party cookie (ng_attr, 90 days), read by /api/checkout. It belongs
//     to this browser, so it survives an IP change and is not shared with other
//     people behind the same IP.
//   - Redis, keyed by client IP (30 days). /api/setup-sh, /api/setup-ps1 and
//     /api/track read it (the install script has no cookie), and /api/checkout
//     falls back to it (the desktop app has no cookie either).
//
// Ad click IDs are sticky: a later visit without one (organic, direct, internal
// navigation) updates the UTM/referrer but keeps the click ID, because Google
// attributes a purchase to an ad click for up to 90 days.

import { Redis } from '@upstash/redis';

let redis;
try {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} catch (e) {
  redis = null;
}

// Fields we care about (kept short to fit URL/script size limits)
const ATTR_FIELDS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'gclid',
  'gbraid',
  'wbraid',
  'fbclid',
  'rdt_cid',
  'ttclid',
  'referrer',
  'landing_path',
];

// Google Ads click identifiers (gbraid/wbraid replace gclid on some iOS traffic).
const CLICK_FIELDS = ['gclid', 'gbraid', 'wbraid'];

const MAX_FIELD_LEN = 200;
const TTL_SECONDS = 2592000; // 30 days — covers the download → install → buy delay (app flow)
const COOKIE_NAME = 'ng_attr';
const COOKIE_MAX_AGE = 60 * 60 * 24 * 90; // Google Ads click lookback window
const CLICK_MAX_AGE_MS = COOKIE_MAX_AGE * 1000;

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return xff.split(',')[0].trim();
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

function sanitize(v) {
  if (v == null) return '';
  return String(v).slice(0, MAX_FIELD_LEN);
}

function readAttrCookie(req) {
  const header = req.headers.cookie || '';
  const match = header.match(new RegExp(`(?:^|;\\s*)${COOKIE_NAME}=([^;]+)`));
  if (!match) return null;
  try {
    const obj = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
    return obj && typeof obj === 'object' ? obj : null;
  } catch (e) {
    return null;
  }
}

function clickStillValid(prev) {
  const t = Date.parse(prev.click_ts || prev._ts || '');
  return Number.isFinite(t) && Date.now() - t < CLICK_MAX_AGE_MS;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST' && req.method !== 'GET') {
    res.status(405).json({ ok: false });
    return;
  }

  // Accept either POST JSON body or GET query params
  const src = req.method === 'POST' ? (req.body || {}) : req.query;

  const attr = {};
  for (const f of ATTR_FIELDS) {
    const v = sanitize(src[f]);
    if (v) attr[f] = v;
  }

  // Nothing useful — don't store
  if (Object.keys(attr).length === 0) {
    res.status(200).json({ ok: true, stored: false });
    return;
  }

  const ip = getClientIp(req);
  const now = new Date().toISOString();
  attr._ts = now;

  if (CLICK_FIELDS.some((f) => attr[f])) {
    attr.click_ts = now;
  } else {
    // No ad click on this visit: keep the one from an earlier visit, if any.
    let previous = readAttrCookie(req);
    if (!previous && redis && ip && ip !== 'unknown') {
      try {
        const raw = await redis.get(`nogoon:attr:ip:${ip}`);
        previous = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (e) {
        previous = null;
      }
    }
    if (previous && CLICK_FIELDS.some((f) => previous[f]) && clickStillValid(previous)) {
      for (const f of CLICK_FIELDS) {
        if (previous[f]) attr[f] = sanitize(previous[f]);
      }
      attr.click_ts = previous.click_ts || previous._ts;
    }
  }

  const country = sanitize(req.headers['x-vercel-ip-country']).toUpperCase();
  if (/^[A-Z]{2}$/.test(country)) attr.country = country;

  let stored = false;
  if (redis && ip && ip !== 'unknown') {
    try {
      await redis.set(`nogoon:attr:ip:${ip}`, JSON.stringify(attr), { ex: TTL_SECONDS });
      stored = true;
    } catch (e) {
      console.error('[attr] Redis error:', e.message);
    }
  }

  const cookieValue = Buffer.from(JSON.stringify(attr), 'utf8').toString('base64url');
  res.setHeader(
    'Set-Cookie',
    `${COOKIE_NAME}=${cookieValue}; Max-Age=${COOKIE_MAX_AGE}; Path=/; SameSite=Lax; Secure; HttpOnly`,
  );

  res.status(200).json({ ok: true, stored });
}
