import Stripe from 'stripe';
import { Redis } from '@upstash/redis';
import { BookingError, bookings } from '../lib/booking.js';
import { clientIp } from '../lib/posthog.js';

function getService() {
  const { STRIPE_SECRET_KEY, UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN, VERCEL_ENV } = process.env;
  const live = /^(sk|rk)_live_/.test(STRIPE_SECRET_KEY);
  const allow = VERCEL_ENV === 'production' && live;
  return bookings({
    stripe: allow && STRIPE_SECRET_KEY && new Stripe(STRIPE_SECRET_KEY),
    redis: allow && UPSTASH_REDIS_REST_URL && UPSTASH_REDIS_REST_TOKEN && Redis.fromEnv(),
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const service = getService();
    if (req.method === 'GET') return res.status(200).json(await service.availability());
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Method not allowed' });
    }
    const { slot, token, cancel } = req.body || {};
    const fields = [slot, token, cancel].filter(value => value !== undefined);
    if (!/^application\/json\b/i.test(req.headers['content-type']) ||
        fields.length !== 1 || typeof fields[0] !== 'string') {
      return res.status(400).json({ error: 'Expected one time or booking reference' });
    }
    const result = slot === undefined
      ? await service.status(token ?? cancel, cancel !== undefined)
      : await service.start(slot, clientIp(req));
    return res.status(200).json(result);
  } catch (error) {
    if (error instanceof BookingError) return res.status(error.status).json({ error: error.message });
    console.error('[booking] Unavailable', error.type || error.name);
    return res.status(503).json({ error: 'Booking temporarily unavailable' });
  }
}
