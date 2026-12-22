import { FREE_KEY } from '../lib/free.js';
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

// Allowed license key format: NGON-XXXX-XXXX-XXXX (alphanumeric, no ambiguous chars)
const KEY_REGEX = /^NGON-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/;

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const validate = req.method === 'GET';
  if (!validate && req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const key = validate ? req.query?.key : req.body?.key;
  if (!key || typeof key !== 'string') {
    return res.status(400).json({ ok: false, error: 'Missing key' });
  }

  const normalized = key.trim().toUpperCase();
  if (!KEY_REGEX.test(normalized)) {
    return res.status(400).json({ ok: false, error: 'Invalid license key format' });
  }

  // Desktop clients validate before installation and POST only after success.
  // This public key can be reused, even if the historical order store is down.
  if (normalized === FREE_KEY) {
    if (!validate) await phTrack({ req, event: 'license_activated', properties: { access: 'free' } });
    return res.status(200).json({ ok: true, free: true });
  }

  if (!redis) return res.status(500).json({ ok: false, error: 'Server error' });

  try {
    const raw = await redis.get(`nogoon:license:${normalized}`);
    if (!raw) {
      return res.status(404).json({ ok: false, error: 'License key not found' });
    }

    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (data.used) {
      return res.status(409).json({ ok: false, error: 'License key already used' });
    }

    if (validate) return res.status(200).json({ ok: true });
    await redis.set(
      `nogoon:license:${normalized}`,
      JSON.stringify({ ...data, used: true, activatedAt: Date.now() }),
      { ex: 86400 * 365 }
    );

    // PostHog: the licence key was used, so the block is now permanent.
    await phTrack({ req, redis, event: 'license_activated', properties: { $set: { is_permanent: true } } });

    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('[activate] error:', e.message);
    return res.status(500).json({ ok: false, error: 'Server error' });
  }
}
