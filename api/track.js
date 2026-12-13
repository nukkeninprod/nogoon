import { Redis } from '@upstash/redis';
import { track as phTrack } from '../lib/posthog.js';

let redis;
try {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} catch (e) {
  redis = null;
}

const ATTR_FIELDS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'gclid', 'fbclid', 'rdt_cid', 'ttclid', 'referrer', 'landing_path',
];

// Steps the Mac app reports about itself. The Windows app reports the same
// steps to /api/windows; both end up under the same event names in PostHog.
const APP_EVENTS = new Map([
  ['app_open', 'app_open'],
  ['install_started', 'app_install_started'],
  ['install_success', 'app_install_success'],
  ['install_failed', 'app_install_failed'],
]);
const text = (v, max, pattern) => (typeof v === 'string' && v.length <= max && pattern.test(v) ? v : undefined);

function getClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  if (xff) return xff.split(',')[0].trim();
  return req.headers['x-real-ip'] || req.socket?.remoteAddress || 'unknown';
}

function deriveSource(attr) {
  if (attr.gclid) return 'google_ads';  // gclid = Google Ads click ID — always paid
  if (attr.utm_source) return attr.utm_source;
  if (attr.fbclid) return 'facebook';
  if (attr.rdt_cid) return 'reddit';
  if (attr.ttclid) return 'tiktok';
  if (attr.referrer) {
    try {
      const h = new URL(attr.referrer).hostname.replace(/^www\./, '');
      if (h) return h;
    } catch (e) { /* ignore */ }
  }
  return '';
}

export default async function handler(req, res) {
  // Old Windows clients can report verification failures/reruns as installs.
  if (req.query.os === 'win' && (req.query.verify === 'fail' || req.query.rerun === '1')) {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send('ok');
  }
  // t=app: a step inside the Mac app (opened, install started, succeeded or
  // failed). PostHog only: none of the admin counters below are touched.
  if (req.query.t === 'app') {
    const event = typeof req.query.e === 'string' ? APP_EVENTS.get(req.query.e) : undefined;
    if (event && req.query.os === 'mac') {
      await phTrack({
        req, redis, event,
        uuid: text(req.query.id, 36, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i),
        properties: {
          os: 'mac',
          mode: text(req.query.m, 20, /^[a-z_]+$/),
          app_version: text(req.query.v, 20, /^[0-9a-z.+-]+$/i),
          app_client_id: text(req.query.cid, 64, /^[0-9a-z-]+$/i),
        },
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).send('ok');
  }
  const type = req.query.t; // 'free' or 'paid'
  const os = req.query.os || 'unknown'; // 'mac' or 'win'

  if (!type || !['free', 'paid'].includes(type)) {
    res.status(200).send('ok');
    return;
  }

  const key = `nogoon:${type}:${os}`;
  const ts = new Date().toISOString();

  // Collect attribution baked into the URL by /api/setup-sh or /api/setup-ps1
  const attr = {};
  for (const f of ATTR_FIELDS) {
    const v = req.query[f];
    if (v) attr[f] = String(v).slice(0, 200);
  }

  // Fallback: if the script was fetched via the static /setup.sh (no attribution
  // baked in), try to recover attribution by client IP from /api/attr cache.
  if (Object.keys(attr).length === 0 && redis) {
    try {
      const ip = getClientIp(req);
      if (ip && ip !== 'unknown') {
        const raw = await redis.get(`nogoon:attr:ip:${ip}`);
        if (raw) {
          const fromIp = typeof raw === 'string' ? JSON.parse(raw) : raw;
          for (const f of ATTR_FIELDS) {
            if (fromIp[f]) attr[f] = fromIp[f];
          }
        }
      }
    } catch (e) {
      console.error('[track] IP attr lookup error:', e.message);
    }
  }

  const source = deriveSource(attr) || 'direct';
  const entry = { type, os, ts, source, ...attr };

  // For free trials, classify as first install vs reinstall by client IP and
  // count how many times this IP has hit /api/track?t=free. IPs on US/UK/AU
  // residential desktop ISPs are stable for weeks/months, which is plenty to
  // distinguish a reinstall after the 72h trial expires.
  if (type === 'free' && redis) {
    try {
      const ip = getClientIp(req);
      if (ip && ip !== 'unknown') {
        const countKey = `nogoon:free:ip:${ip}:count`;
        const total = await redis.incr(countKey);
        // Refresh TTL to 90 days on every call (active users stay tracked)
        await redis.expire(countKey, 60 * 60 * 24 * 90);
        const reinstallCount = total - 1; // 0 on first install
        entry.event = total === 1 ? 'free_first' : 'free_reinstall';
        entry.reinstall_count = reinstallCount;
        // Maintain a sorted set of per-IP reinstall counts for distribution.
        // Score = number of reinstalls (>=1). First installs are not added.
        if (total > 1) {
          await redis.zadd('nogoon:free:reinstall_zset', { score: reinstallCount, member: ip });
        }
      }
    } catch (e) {
      console.error('[track] reinstall check error:', e.message);
    }
  }

  console.log(`[track] ${type}${entry.event ? ':' + entry.event : ''}${entry.reinstall_count != null ? ' (#' + entry.reinstall_count + ')' : ''} ${os} src=${source} @ ${ts}`);

  if (redis) {
    try {
      await redis.incr(key);
      // Per-source counter for fast aggregation in admin
      await redis.incr(`nogoon:${type}:${os}:src:${source}`);
      // First-install vs reinstall counters for free trials
      if (type === 'free' && entry.event) {
        await redis.incr(`nogoon:${entry.event}:${os}`);
        await redis.incr(`nogoon:${entry.event}:${os}:src:${source}`);
      }
      await redis.lpush('nogoon:log', JSON.stringify(entry));
      await redis.ltrim('nogoon:log', 0, 499);
    } catch (e) {
      console.error('[track] Redis error:', e.message);
    }
  }

  // PostHog: the free block was installed. Same person as the page views
  // when the visitor's connection is known (see lib/posthog.js).
  // The install script pings three times: at the start of an install, when
  // it finds the block already in place (rerun=1), and when its own check
  // fails afterwards (verify=fail). Only the first one is a trial.
  if (type === 'free') {
    const phEvent = req.query.verify === 'fail' ? 'trial_install_failed'
      : req.query.rerun === '1' ? 'trial_already_active'
      : 'trial_started';
    await phTrack({
      req, redis, event: phEvent,
      properties: {
        os, source,
        install: entry.event === 'free_reinstall' ? 'repeat' : 'first',
        repeat_count: entry.reinstall_count,
        utm_source: attr.utm_source, utm_campaign: attr.utm_campaign, utm_term: attr.utm_term,
        landing_path: attr.landing_path,
        $set: phEvent === 'trial_started' ? { os, has_trial: true } : undefined,
      },
    });
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send('ok');
}
