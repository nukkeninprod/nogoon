import Stripe from 'stripe';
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

export default async function handler(req, res) {
  try {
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

    const checkoutParams = {
      mode: 'payment',
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: {
              name: isTest
                ? '[TEST] Permanent Blocker Script'
                : (isApp ? 'Nogoon — Permanent Block License Key' : 'Permanent Blocker Script'),
              description: isApp
                ? "One-time licence key to enter in order to block permanently. No subscription. No app to manage. Just enter it once and it's done for good."
                : "One-time setup. Block it permanently on macOS & Windows. No subscription. No app to manage. Just execute a script and it's done.",
              images: [isApp
                ? 'https://nogoon.io/license-key-buy.png?v=2'
                : 'https://nogoon.io/page-success.png'],
            },
            unit_amount: isTest ? 100 : 900, // $1.00 in test, $9.00 in prod
          },
          quantity: 1,
        },
      ],
      success_url: `${baseUrl}/success?session_id={CHECKOUT_SESSION_ID}${wantsJson ? '&source=app' : ''}`,
      cancel_url: `${baseUrl}/`,
      metadata,
      payment_intent_data: { metadata },
    };

    // Omit payment_method_types so Stripe Checkout uses the payment methods
    // configured in the Dashboard. Fall back to card-only if Stripe rejects it.
    let paymentMethodsMode = 'dashboard';
    let session;
    try {
      session = await stripeClient.checkout.sessions.create(checkoutParams);
    } catch (dashboardErr) {
      paymentMethodsMode = 'card_fallback';
      console.warn('Dashboard payment methods failed; falling back to card:', dashboardErr.message);
      session = await stripeClient.checkout.sessions.create({
        ...checkoutParams,
        payment_method_types: ['card'],
      });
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
      res.status(200).json({ url: session.url, sessionId: session.id, paymentMethodsMode });
      return;
    }

    res.redirect(303, session.url);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create checkout session' });
  }
}
