// /api/gads-cron — keeps Google Ads purchase reporting complete.
//
// Runs every few hours (see "crons" in vercel.json). For the sales of the last
// 30 days it reports the ones Google does not have yet, reads the outcome of
// earlier uploads, and passes refunds on. It also stores a health snapshot
// that /api/gads-health returns.
//
// Running it twice is harmless: Google deduplicates on the Stripe session ID.
// Access: Vercel cron, the admin secret, or CRON_SECRET when that is set.

import Stripe from 'stripe';
import { Redis } from '@upstash/redis';
import { reconcile } from '../lib/gads.js';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

let redis;
try {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} catch (e) {
  redis = null;
}

const LOCK_KEY = 'nogoon:gads:cron-lock';

function allowed(req) {
  const admin = req.query.secret || req.headers['x-admin-secret'];
  if (process.env.ADMIN_SECRET && admin === process.env.ADMIN_SECRET) return true;
  const cronSecret = process.env.CRON_SECRET;
  if (cronSecret) return req.headers.authorization === `Bearer ${cronSecret}`;
  return /vercel-cron/i.test(req.headers['user-agent'] || '');
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!allowed(req)) return res.status(401).json({ error: 'unauthorized' });
  if (!redis) return res.status(500).json({ error: 'redis_unavailable' });

  // One run at a time.
  const gotLock = await redis.set(LOCK_KEY, '1', { nx: true, ex: 120 });
  if (!gotLock) return res.status(200).json({ ok: true, skipped: 'already_running' });

  try {
    const { health, summary } = await reconcile({ stripe, redis });
    console.log(`[google-ads] cron: ${JSON.stringify(summary)} health=${health.ok ? 'ok' : (health.oauth.code || 'api_error')}`);
    return res.status(200).json({ ok: true, health_ok: health.ok, summary });
  } catch (e) {
    console.error('[google-ads] cron failed:', e.message);
    return res.status(500).json({ error: 'cron_failed' });
  } finally {
    await redis.del(LOCK_KEY).catch(() => {});
  }
}
