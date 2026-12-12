// /api/gads-health — is Google Ads purchase reporting working?
//
// Admin only. Returns the health of the Google connection (credential, API
// access, conversion action) and what happened to the latest sales. No secret
// values and no customer data are returned.
//
//   ?live=1   run the check now instead of returning the cron's last snapshot.
//             It sends a validate-only request: nothing is recorded at Google.

import { Redis } from '@upstash/redis';
import { checkHealth, recentRecords, HEALTH_KEY } from '../lib/gads.js';

let redis;
try {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} catch (e) {
  redis = null;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const secret = req.query.secret || req.headers['x-admin-secret'];
  if (!process.env.ADMIN_SECRET || secret !== process.env.ADMIN_SECRET) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  if (!redis) return res.status(500).json({ error: 'redis_unavailable' });

  try {
    let health = null;
    if (req.query.live === '1') {
      health = (await checkHealth()).health;
    } else {
      const raw = await redis.get(HEALTH_KEY);
      health = typeof raw === 'string' ? JSON.parse(raw) : raw;
    }

    const records = await recentRecords(redis, 100);
    const counts = {};
    for (const r of records) {
      const key = r.status === 'skipped' ? `skipped_${r.reason || 'other'}` : r.status;
      counts[key] = (counts[key] || 0) + 1;
    }

    return res.status(200).json({
      fetchedAt: new Date().toISOString(),
      health,
      counts,
      records: records.map((r) => ({
        id: r.id,
        paid_ts: r.paid_ts,
        status: r.status,
        reason: r.reason || null,
        click: r.click || null,
        api: r.api || null,
        attempts: r.attempts || 0,
        value: r.value,
        currency: r.currency,
        country: r.country || null,
        error: r.error ? { code: r.error.code, kind: r.error.kind } : null,
        refund: r.refund ? { status: r.refund.status, code: r.refund.code || null } : null,
        last_ts: r.last_ts,
      })),
    });
  } catch (e) {
    console.error('[google-ads] health failed:', e.message);
    return res.status(500).json({ error: 'health_failed' });
  }
}
