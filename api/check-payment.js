import { FREE_SESSION } from '../lib/free.js';
import Stripe from 'stripe';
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

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { session } = req.query;
  // A page visit must never count as a purchase or trigger installation.
  if (session === FREE_SESSION) return res.status(200).json({ paid: false, free: true, amount: 0 });
  if (!session || typeof session !== 'string' || !/^cs_(live|test)_[A-Za-z0-9]+$/.test(session)) {
    return res.status(400).json({ error: 'Invalid session' });
  }

  // details=1 (success page): also return the amount, so the purchase event
  // carries the real order value. Needs Stripe, so it skips the Redis fast path.
  const wantsDetails = req.query.details === '1';

  try {
    // Fast path: Redis already marked paid by webhook
    if (redis && !wantsDetails) {
      const val = await redis.get(`nogoon:paid:${session}`);
      if (val === '1') return res.status(200).json({ paid: true });
    }

    // Fallback: ask Stripe directly (handles webhook delay)
    const key = session.startsWith('cs_test_') ? process.env.STRIPE_TEST_SECRET_KEY : process.env.STRIPE_SECRET_KEY;
    const stripeSession = await new Stripe(key).checkout.sessions.retrieve(session);
    if (stripeSession.metadata?.kind === 'setup_session') {
      return res.status(404).json({ error: 'No license for this session' });
    }
    const paid = stripeSession.payment_status === 'paid';

    // Cache in Redis so future polls are fast
    if (paid && redis) {
      await redis.set(`nogoon:paid:${session}`, '1', { ex: 86400 }).catch(() => {});
    }

    if (wantsDetails) {
      return res.status(200).json({
        paid,
        amount: stripeSession.amount_total,
        currency: stripeSession.currency,
        livemode: stripeSession.livemode,
      });
    }

    return res.status(200).json({ paid });
  } catch (e) {
    console.error('check-payment error:', e.message);
    return res.status(500).json({ error: 'Internal error' });
  }
}
