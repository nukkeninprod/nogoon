import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { randomUUID } from 'node:crypto';

const read = (file) => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const backend = read('api/checkout.js')
  .replace(/^import .*$/gm, '')
  .replace('export default ', '');

function server({ unavailable = false, pk = 'pk_live_fixture' } = {}) {
  const store = new Map(),
    created = [],
    expired = [];
  const order = {
    id: 'cs_live_fixture',
    status: 'open',
    client_secret: 'private_fixture',
    metadata: { platform: 'win' },
  };
  const sessions = {
    create: async (params, options) => {
      created.push({ params, options });
      if (params.ui_mode) {
        if (unavailable) throw new Error('Stripe unavailable');
        return order;
      }
      return { id: 'hosted', url: 'https://checkout.stripe.com/example' };
    },
    retrieve: async (id) =>
      id === order.id ? order : { status: 'open', url: 'https://checkout.stripe.com/example' },
    expire: async (id) => {
      expired.push(id);
    },
  };
  const handler = runInNewContext(backend + '\nhandler', {
    process: { env: { STRIPE_PUBLISHABLE_KEY: pk } },
    URL,
    Buffer,
    randomUUID,
    console: { warn() {}, error() {} },
    Stripe: class {
      checkout = { sessions };
    },
    Redis: class {
      async get(k) {
        return store.get(k);
      }
      async set(k, v) {
        store.set(k, v);
      }
    },
    resolveDistinctId: async () => ({ id: 'buyer' }),
    phCapture: async () => {},
  });
  async function request(query, body) {
    const headers = {};
    const res = {
      setHeader(k, v) {
        headers[k] = v;
      },
      status(n) {
        this.code = n;
        return this;
      },
      json(value) {
        this.value = value;
      },
      redirect(n, url) {
        this.code = n;
        this.url = url;
      },
    };
    await handler(
      { method: body ? 'POST' : 'GET', query, body, url: '/api/checkout', headers: { host: 'nogoon.io' } },
      res,
    );
    assert.match(headers['Cache-Control'], /no-store/);
    return res;
  }
  return { order, created, expired, request };
}

const desktop = { app: '1', json: '1', os: 'win', app_version: '0.2.1' };
const resume = { resume: '1' };

test('app handoff preserves session, price and attribution without putting Stripe secrets in the URL', async () => {
  const { request, order, created } = server();
  const response = await request(desktop);
  const { params, options } = created[0];
  assert.equal(response.value.sessionId, order.id);
  assert.match(response.value.url, /^https:\/\/nogoon\.io\/checkout#[a-f0-9-]{36}$/);
  assert.ok(!JSON.stringify(response.value).includes(order.client_secret));
  assert.equal(params.ui_mode, 'elements');
  assert.match(options.apiVersion, /endive/);
  assert.equal(params.line_items[0].price_data.unit_amount, 900);
  assert.equal(params.metadata.platform, 'win');
  assert.equal(params.metadata.ph_id, 'buyer');
  assert.equal(params.metadata.app_version, '0.2.1');
  assert.deepEqual(params.payment_intent_data.metadata, params.metadata);
  assert.match(params.return_url, /success\?session_id=\{CHECKOUT_SESSION_ID\}&source=app/);
  assert.equal(params.success_url, undefined);
  assert.equal(params.cancel_url, undefined);
  const token = response.value.url.split('#')[1];
  for (let i = 0; i < 2; i++) {
    const { value } = await request(resume, { token });
    assert.equal(value.clientSecret, order.client_secret);
    assert.equal(value.publishableKey, 'pk_live_fixture');
  }
  assert.equal(created.length, 1);
  order.status = 'complete';
  assert.match(
    (await request(resume, { token, hosted: true })).value.url,
    /^\/success\?session_id=cs_live_fixture&source=app/,
  );
  assert.equal(created.length, 1);
});

test('missing, expired and invalid references never create a second order', async () => {
  const { request, created, order } = server();
  assert.equal((await request(resume, { token: 'cs_live_fixture' })).code, 400);
  assert.equal((await request(resume, { token: randomUUID() })).code, 410);
  const token = (await request(desktop)).value.url.split('#')[1];
  order.status = 'expired';
  assert.equal((await request(resume, { token })).code, 410);
  assert.equal(created.length, 1);
});

test('hosted recovery expires original first and reuses the hosted link on reload', async () => {
  const { request, created, expired, order } = server();
  const token = (await request(desktop)).value.url.split('#')[1];
  for (const hosted of [true, false])
    assert.match((await request(resume, { token, hosted })).value.url, /^https:\/\/checkout.stripe.com\//);
  assert.deepEqual(expired, [order.id]);
  assert.equal(created.length, 2);
  assert.equal(created[1].params.metadata.platform, 'win');
  assert.match(created[1].params.success_url, /source=app/);
});

test('test mode, legacy checkout and missing configuration keep hosted checkout', async () => {
  for (const [options, query] of [
    [{ pk: '' }, desktop],
    [{ unavailable: true }, desktop],
    [{}, {}],
    [{}, { ...desktop, test: '1' }],
  ]) {
    const { request, created } = server(options);
    const res = await request(query);
    assert.match(res.value?.url || res.url, /^https:\/\/checkout.stripe.com\//);
    const params = created.at(-1).params;
    assert.equal(params.line_items[0].price_data.unit_amount, query.test ? 100 : 900);
    assert.equal(params.ui_mode, undefined);
  }
});

test('express checkout requests Apple Pay on supported desktop browsers and prioritizes it', () => {
  const options = read('public/checkout.js').match(/createExpressCheckoutElement\((\{[^;]+\})\)/)?.[1];
  assert.ok(options);
  const wallet = runInNewContext('(' + options + ')');
  assert.equal(wallet.paymentMethods.applePay, 'always');
  assert.equal(wallet.paymentMethodOrder[0], 'apple_pay');
});

test('checkout screen protects handoff before analytics and delegates payment fields to Stripe', () => {
  const html = read('public/checkout.html');
  assert.ok(html.indexOf('history.replaceState') < html.indexOf('/ph.js'));
  assert.ok(html.includes('https://js.stripe.com/endive/stripe.js'));
  assert.doesNotMatch(html, /<input|pk_live_|cs_live_/);
  assert.match(html, /noindex/);
  assert.equal(
    JSON.parse(read('vercel.json')).rewrites.find((r) => r.source === '/checkout').destination,
    '/checkout.html',
  );
});
