import Stripe from 'stripe';
import { randomUUID } from 'node:crypto';
import { resolveDistinctId, capture as phCapture } from '../lib/posthog.js';
import { Redis } from '@upstash/redis';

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

const ATTR_FIELDS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term',
  'gclid', 'gbraid', 'wbraid', 'click_ts', 'fbclid', 'rdt_cid', 'ttclid',
  'referrer', 'landing_path',
];

const hasAdClick = (a) => Boolean(a.gclid || a.gbraid || a.wbraid);

function getClientIp(req) {
  return (
    req.headers['x-forwarded-for']?.split(',')[0]?.trim() ||
    req.headers['x-real-ip'] ||
    req.socket?.remoteAddress ||
    'unknown'
  );
}

function pickAttr(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  for (const f of ATTR_FIELDS) {
    if (obj[f]) out[f] = String(obj[f]).slice(0, 450); // Stripe metadata value max 500 chars
  }
  return out;
}

// Attribution cookie set by /api/attr on the landing page.
function loadAttrFromCookie(req) {
  const match = (req.headers.cookie || '').match(/(?:^|;\s*)ng_attr=([^;]+)/);
  if (!match) return {};
  try {
    return pickAttr(JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')));
  } catch (e) {
    return {};
  }
}

async function loadAttrByIp(ip) {
  if (!redis || !ip || ip === 'unknown') return {};
  try {
    const raw = await redis.get(`nogoon:attr:ip:${ip}`);
    if (!raw) return {};
    return pickAttr(typeof raw === 'string' ? JSON.parse(raw) : raw);
  } catch (e) {
    console.error('[checkout] attr lookup error:', e.message);
    return {};
  }
}

// Keep the Elements API version local to this integration. The hosted flow,
// existing webhook and older desktop builds keep their original defaults.
const elementsOptions = { apiVersion: '2026-12-16.endive' };
const checkoutKey = token => 'nogoon:checkout:' + token;
const publishableKey = () => process.env.STRIPE_PUBLISHABLE_KEY?.trim();

async function resumeCheckout(req, res) {
  const { token, hosted } = req.body || {};
  if (typeof token !== 'string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(token)) {
    return res.status(400).json({ error: 'Invalid checkout link' });
  }
  const id = await redis.get(checkoutKey(token));
  if (!id) return res.status(410).json({ error: 'Checkout expired' });
  const session = await stripe.checkout.sessions.retrieve(id, {}, elementsOptions);
  if (session.status === 'complete') {
    return res.status(200).json({ url: '/success?session_id=' + encodeURIComponent(id) + '&source=app' });
  }
  if (session.status !== 'open') return res.status(410).json({ error: 'Checkout expired' });
  if (session.url) return res.status(200).json({ url: session.url });
  if (hosted === true) {
    // Explicit recovery only. Never leave two payable links for the same order.
    await stripe.checkout.sessions.expire(id, {}, elementsOptions);
    const replacement = await stripe.checkout.sessions.create({
      ...orderParams(session.metadata, true, false),
      success_url: 'https://nogoon.io/success?session_id={CHECKOUT_SESSION_ID}&source=app',
      cancel_url: 'https://nogoon.io/',
    }, { idempotencyKey: 'hosted-' + id });
    await redis.set(checkoutKey(token), replacement.id, { ex: 86400 });
    return res.status(200).json({ url: replacement.url });
  }
  if (!session.client_secret || !publishableKey()?.startsWith('pk_live_')) {
    return res.status(503).json({ error: 'Checkout unavailable' });
  }
  return res.status(200).json({ clientSecret: session.client_secret, publishableKey: publishableKey() });
}

function orderParams(metadata, isApp, isTest) {
  const product = isApp ? {
    name: 'Nogoon — Permanent Block License Key',
    description: 'One license for one computer. Pay once, no subscription.',
    images: ['https://nogoon.io/license-key-buy.png?v=2'],
  } : {
    name: 'Permanent Blocker Script',
    description: "One-time setup. Block it permanently on macOS & Windows. No subscription. No app to manage. Just execute a script and it's done.",
    images: ['https://nogoon.io/page-success.png'],
  };
  if (isTest) product.name = '[TEST] Permanent Blocker Script';
  return {
    mode: 'payment',
    line_items: [{
      price_data: { currency: 'usd', unit_amount: isTest ? 100 : 900, product_data: product },
      quantity: 1,
    }],
    metadata,
    payment_intent_data: { metadata },
  };
}

export default async function handler(req, res) {
  try {
    res.setHeader?.('Cache-Control', 'private, no-store');
    if (req.method === 'POST' && req.query?.resume === '1') {
      return await resumeCheckout(req, res);
    }
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    const baseUrl = `${proto}://${host}`;
    const requestUrl = new URL(req.url || '', baseUrl);
    const wantsJson = req.query?.json === '1' || requestUrl.searchParams.get('json') === '1';
    const isTest = req.query?.test === '1' || requestUrl.searchParams.get('test') === '1';
    const isApp = req.query?.app === '1' || requestUrl.searchParams.get('app') === '1';

    // Use test key in test mode
    const stripeClient = isTest
      ? new Stripe(process.env.STRIPE_TEST_SECRET_KEY)
      : stripe;

    const ip = getClientIp(req);
    // The cookie belongs to this browser, so it wins. The IP record is the
    // fallback: the desktop app has no cookie, and a buyer may have clicked
    // the ad in another browser on the same connection.
    const fromCookie = loadAttrFromCookie(req);
    const fromIp = await loadAttrByIp(ip);
    const useCookie = Object.keys(fromCookie).length > 0 && (hasAdClick(fromCookie) || !hasAdClick(fromIp));
    const attr = useCookie ? fromCookie : fromIp;
    const metadata = { ...attr, attr_ip: ip };
    if (Object.keys(attr).length) metadata.attr_src = useCookie ? 'cookie' : 'ip';
    const country = String(req.headers['x-vercel-ip-country'] || '').toUpperCase();
    if (/^[A-Z]{2}$/.test(country)) metadata.country = country;
    if (req.query?.os === 'win' || /Windows/i.test(req.headers['user-agent'] || '')) {
      metadata.platform = 'win';
      metadata.delivery = isApp ? 'desktop' : 'website';
      if (/^\d+\.\d+\.\d+$/.test(req.query?.app_version || '')) metadata.app_version = req.query.app_version;
    }

    // PostHog: who is paying, so the webhook can report the purchase under
    // the same person as the page views and the trial.
    const phWho = isTest ? null : await resolveDistinctId({ req, redis, ip });
    if (phWho) metadata.ph_id = phWho.id;

    const checkoutParams = orderParams(metadata, isApp, isTest);
    const hosted = {
      ...checkoutParams,
      success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}${wantsJson ? '&source=app' : ''}`,
      cancel_url: `${baseUrl}/`,
    };
    let session, url;
    const paymentMethodsMode = 'dashboard';
    // The desktop app needs a real session ID before it opens the browser.
    // Only an opaque reference crosses that boundary, never the client secret.
    if (isApp && !isTest && process.env.VERCEL_ENV !== 'preview' && publishableKey()?.startsWith('pk_live_') && redis &&
        req.query?.hosted !== '1' && process.env.NOGOON_HOSTED_ONLY !== '1') {
      try {
        const token = randomUUID();
        const elements = await stripe.checkout.sessions.create({
          ...checkoutParams,
          ui_mode: 'elements',
          integration_identifier: 'nogoon_checkout_lywhcxnz',
          return_url: 'https://nogoon.io/success?session_id={CHECKOUT_SESSION_ID}&source=app',
        }, elementsOptions);
        if (!elements.client_secret) throw new Error('Missing Stripe client secret');
        await redis.set(checkoutKey(token), elements.id, { ex: 86400 });
        session = elements;
        url = 'https://nogoon.io/checkout#' + token;
      } catch (error) {
        console.warn('[checkout] using hosted checkout', error.type || error.name, error.code, error.param);
      }
    }
    if (!session) {
      session = await stripeClient.checkout.sessions.create(hosted);
      url = session.url;
    }

    if (phWho) {
      await phCapture({
        distinctId: phWho.id, event: 'checkout_started', ip,
        properties: {
          from: isApp ? 'app' : 'website', os: metadata.platform === 'win' ? 'win' : undefined,
          app_version: metadata.app_version, utm_source: attr.utm_source, utm_campaign: attr.utm_campaign,
          from_google_ads: Boolean(attr.gclid || attr.gbraid || attr.wbraid),
          matched_by: phWho.via,
        },
      });
    }

    if (wantsJson) {
      res.status(200).json({ url, sessionId: session.id, paymentMethodsMode });
      return;
    }

    res.redirect(303, url);
  } catch (err) {
    console.error('[checkout]', err.type || err.name, err.code, err.param);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
}
