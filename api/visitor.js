// /api/visitor — remembers which PostHog visitor was last seen on this IP.
//
// The desktop app and the install scripts carry no browser cookie. Storing
// "IP -> PostHog id" for 30 days lets /api/track, /api/windows, /api/checkout
// and the Stripe webhook report trials and purchases under the same person as
// the page views (see lib/posthog.js).

import { Redis } from '@upstash/redis';
import { clientIp, validVisitorId, linkVisitor } from '../lib/posthog.js';

let redis;
try {
  redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
} catch (e) {
  redis = null;
}

export function createVisitorHandler(store) {
  return async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    if (req.method !== 'POST') return res.status(405).json({ ok: false });
    const id = req.body?.id;
    if (!validVisitorId(id)) return res.status(400).json({ ok: false });
    let stored = false;
    try {
      stored = await linkVisitor(store, clientIp(req), id);
    } catch (e) {
      console.error('[visitor] Redis error:', e.message);
    }
    return res.status(200).json({ ok: true, stored });
  };
}

export default createVisitorHandler(redis);
