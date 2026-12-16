// Nogoon CRM, served at /crm (see the rewrite in vercel.json). All the logic,
// and the access rules, are in lib/crm.js; this file only plugs in the real
// Redis, Stripe and e-mail.

import Stripe from 'stripe';
import { Redis } from '@upstash/redis';
import { createCrm, LINK_TTL, MAILBOX } from '../lib/crm.js';

// The body is read (and size-capped) by lib/crm.js.
export const config = { api: { bodyParser: false } };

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

async function sendEmail({ to, link }) {
  const minutes = Math.round(LINK_TTL / 60);
  const text = [
    'Sign in to the Nogoon CRM:',
    '',
    link,
    '',
    `The link works once, for ${minutes} minutes, and only opens the CRM after you press "Sign in" on the page.`,
    'If you did not ask for it, ignore this e-mail: nobody can sign in without it.',
  ].join('\n');
  const html = `<!doctype html><html><body style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#0c1528;line-height:1.5">
<p>Sign in to the Nogoon CRM:</p>
<p><a href="${link}" style="display:inline-block;background:#1555b8;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600">Open the CRM</a></p>
<p style="color:#5b6880;font-size:14px">The link works once, for ${minutes} minutes. If you did not ask for it, ignore this e-mail: nobody can sign in without it.</p>
</body></html>`;

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'Nogoon CRM <support@nogoon.io>',
      to: [to],
      subject: 'Your Nogoon CRM sign-in link',
      html,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}`);
}

// One message to one customer, written by a person in the CRM. It leaves under
// the name customers already know, and a reply goes to the support mailbox.
async function sendMessage({ to, subject, text, html, key }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      // Resend drops a second request carrying the same key, so a retry cannot
      // deliver the same message twice.
      ...(key ? { 'Idempotency-Key': key } : {}),
    },
    body: JSON.stringify({
      from: `Bruce from Nogoon <${MAILBOX}>`,
      to: [to],
      reply_to: MAILBOX,
      subject,
      html,
      text,
    }),
  });
  if (!res.ok) throw new Error(`Resend error ${res.status}`);
  const data = await res.json().catch(() => ({}));
  return typeof data.id === 'string' ? data.id : '';
}

export default createCrm({ redis, stripe, sendEmail, sendMessage });
