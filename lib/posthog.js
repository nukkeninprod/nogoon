// PostHog: the server side of the funnel (trial, checkout, purchase, licence).
//
// The website loads posthog-js (public/ph.js), which gives each browser an
// anonymous id. The desktop app and the install scripts have no browser
// cookie, so the site also stores "this IP -> that PostHog id" for 30 days
// (/api/visitor). Server events look the id up by IP and are captured under
// the same person as the page views, which is what makes one funnel out of
// landing -> download -> trial -> checkout -> purchase.
//
// Matching by IP is approximate: people behind one shared address (office,
// VPN) can be attributed to the last visitor from that address.
//
// Nothing here may break a request: every function swallows its own errors.

import { createHash } from 'node:crypto';

// Project token: write-only and public by design (it is also in public/ph.js).
export const PH_KEY = 'phc_yCAEMDDSJUSfp38jZXNhy7CFXQRfXohPUzy3AvN6oQZq';
export const PH_HOST = 'https://us.i.posthog.com';

const LINK_TTL_SECONDS = 60 * 60 * 24 * 30;
const ID_OK = /^[A-Za-z0-9_.-]{6,100}$/;
const COOKIE_RE = new RegExp(`(?:^|;\\s*)ph_${PH_KEY}_posthog=([^;]+)`);

// Only production sends events, so tests and preview deployments stay out of
// the data.
export const enabled = () =>
  process.env.VERCEL_ENV === 'production' && process.env.POSTHOG_DISABLED !== '1';

export function clientIp(req) {
  const xff = req?.headers?.['x-forwarded-for'];
  if (xff) return String(xff).split(',')[0].trim();
  return req?.headers?.['x-real-ip'] || req?.socket?.remoteAddress || 'unknown';
}

// Ids minted by posthog-js. Prefixed ids ("ip:...", "stripe:...") are ours and
// are refused from the outside.
export const validVisitorId = (v) => typeof v === 'string' && ID_OK.test(v);

export const linkKey = (ip) => `nogoon:ph:ip:${ip}`;

export const ipDistinctId = (ip) =>
  `ip:${createHash('sha256').update(String(ip)).digest('hex').slice(0, 24)}`;

// The posthog-js cookie, when the request comes from a browser on the site.
export function idFromCookie(req) {
  try {
    const m = COOKIE_RE.exec(req?.headers?.cookie || '');
    if (!m) return null;
    const id = JSON.parse(decodeURIComponent(m[1]))?.distinct_id;
    return validVisitorId(id) ? id : null;
  } catch {
    return null;
  }
}

export async function linkVisitor(redis, ip, id) {
  if (!redis || !ip || ip === 'unknown' || !validVisitorId(id)) return false;
  await redis.set(linkKey(ip), id, { ex: LINK_TTL_SECONDS });
  return true;
}

// Who is this request? Browser cookie, else the visitor last seen on this IP,
// else a stable id derived from the IP.
export async function resolveDistinctId({ req, redis, ip } = {}) {
  try {
    const fromCookie = req ? idFromCookie(req) : null;
    if (fromCookie) return { id: fromCookie, via: 'cookie' };
    const addr = ip || (req ? clientIp(req) : 'unknown');
    if (!addr || addr === 'unknown') return null;
    if (redis) {
      try {
        const linked = await redis.get(linkKey(addr));
        if (validVisitorId(linked)) return { id: linked, via: 'ip_link' };
      } catch { /* fall through to the IP-derived id */ }
    }
    return { id: ipDistinctId(addr), via: 'ip_hash' };
  } catch {
    return null;
  }
}

// A stable UUID from any string, so a retried delivery is not counted twice.
export function uuidFrom(text) {
  const h = createHash('sha256').update(String(text)).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function clean(properties) {
  const out = {};
  for (const [k, v] of Object.entries(properties || {})) {
    if (v !== undefined && v !== null && v !== '') out[k] = v;
  }
  return out;
}

export async function capture({ distinctId, event, properties, ip, timestamp, uuid, fetchImpl = fetch, force = false }) {
  if (!force && !enabled()) return false;
  if (!distinctId || !event) return false;
  try {
    const body = {
      api_key: PH_KEY,
      event,
      distinct_id: distinctId,
      properties: { ...clean(properties), $lib: 'nogoon-server' },
    };
    // Geolocate on the visitor, not on the server that relays the event.
    if (ip && ip !== 'unknown') body.properties.$ip = ip;
    if (timestamp) body.timestamp = timestamp;
    if (uuid) body.uuid = uuid;
    const res = await fetchImpl(`${PH_HOST}/i/v0/e/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(1500),
    });
    return Boolean(res?.ok);
  } catch (e) {
    console.error('[posthog] capture failed:', e?.message || e);
    return false;
  }
}

// Where a connection came from, from what /api/attr stored for it. Same rules
// as /api/track, so a trial has the same source on Mac and on Windows.
export function sourceOf(attr = {}) {
  if (attr.gclid || attr.gbraid || attr.wbraid) return 'google_ads';
  if (attr.utm_source) return String(attr.utm_source);
  if (attr.fbclid) return 'facebook';
  if (attr.rdt_cid) return 'reddit';
  if (attr.ttclid) return 'tiktok';
  if (attr.referrer) {
    try {
      const h = new URL(attr.referrer).hostname.replace(/^www\./, '');
      if (h) return h;
    } catch { /* not a URL */ }
  }
  return 'direct';
}

export async function attributionForIp(redis, ip) {
  if (!redis || !ip || ip === 'unknown') return {};
  try {
    const raw = await redis.get(`nogoon:attr:ip:${ip}`);
    if (!raw) return {};
    const attr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return attr && typeof attr === 'object' ? attr : {};
  } catch {
    return {};
  }
}

// The Windows app runs the installer with tracking off and reports its own
// events to /api/windows, so /api/track never sees a Windows trial. This sends
// the same `trial_started` as the Mac install does, once per app event.
// `event` is a validated Windows event (install_success, mode free).
export async function windowsTrial({ req, redis, ip, event, fetchImpl, force = false }) {
  if (!force && !enabled()) return null;
  try {
    if (!event || event.event !== 'install_success' || event.mode !== 'free') return null;
    let n;
    if (redis) {
      try {
        // The app retries a delivery until it is acknowledged.
        const fresh = await redis.set(`nogoon:ph:trial:evt:${event.event_id}`, 1, { nx: true, ex: 60 * 60 * 24 * 7 });
        if (fresh === null) return null;
        const key = `nogoon:ph:trials:win:${event.client_id}`;
        n = Number(await redis.incr(key)) || undefined;
        await redis.expire(key, 60 * 60 * 24 * 90);
      } catch { /* count unknown: still report the trial */ }
    }
    const attr = await attributionForIp(redis, ip);
    return await track({
      req, redis, ip, fetchImpl, force,
      event: 'trial_started',
      uuid: uuidFrom(`trial:${event.event_id}`),
      properties: {
        os: 'win', source: sourceOf(attr),
        install: n > 1 ? 'repeat' : 'first',
        repeat_count: n ? n - 1 : undefined,
        utm_source: attr.utm_source, utm_campaign: attr.utm_campaign, utm_term: attr.utm_term,
        landing_path: attr.landing_path,
        app_version: event.version, app_client_id: event.client_id,
        $set: { os: 'win', has_trial: true },
      },
    });
  } catch (e) {
    console.error('[posthog] windows trial failed:', e?.message || e);
    return null;
  }
}

// Resolve the person, then capture. Returns the id used, or null.
export async function track({ req, redis, event, properties, ip, distinctId, timestamp, uuid, fetchImpl, force = false }) {
  if (!force && !enabled()) return null;
  try {
    const addr = ip || (req ? clientIp(req) : undefined);
    const who = distinctId
      ? { id: distinctId, via: 'given' }
      : await resolveDistinctId({ req, redis, ip: addr });
    if (!who) return null;
    await capture({
      distinctId: who.id,
      event,
      properties: { ...properties, matched_by: who.via },
      ip: addr,
      timestamp,
      uuid,
      fetchImpl,
      force,
    });
    return who.id;
  } catch (e) {
    console.error('[posthog] track failed:', e?.message || e);
    return null;
  }
}
