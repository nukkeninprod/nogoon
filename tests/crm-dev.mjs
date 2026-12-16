// Local preview of the CRM with made-up customers and nothing real behind it:
//   node tests/crm-dev.mjs        → http://localhost:4173/crm
// Sign in as support@nogoon.io; the sign-in link is printed here instead of
// being e-mailed, and so is every message "sent" from the page.

import http from 'node:http';
import { createCrm } from '../lib/crm.js';
import { FakeRedis, fakeStripe, SAMPLE_SESSIONS } from './crm-fakes.mjs';

const port = Number(process.env.PORT) || 4173;
const handler = createCrm({
  redis: new FakeRedis(),
  stripe: fakeStripe(SAMPLE_SESSIONS),
  env: { CRM_ALLOWED_EMAILS: 'support@nogoon.io' },
  sendEmail: async ({ to, link }) => console.log(`[crm-dev] sign-in link for ${to}: ${link}`),
  sendMessage: async ({ to, subject, html }) => {
    const px = /src="([^"]+a=px[^"]+)"/.exec(html);
    console.log(`[crm-dev] message to ${to}: ${subject}` + (px ? `\n[crm-dev]   opened when this is fetched: ${px[1].replace(/&amp;/g, '&')}` : ''));
    return 'dev';
  },
});

http.createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  if (path === '/crm' || path === '/api/crm') return handler(req, res);
  res.statusCode = 404;
  res.end('not found');
}).listen(port, () => console.log(`[crm-dev] http://localhost:${port}/crm`));
