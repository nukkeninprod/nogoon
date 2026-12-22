import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';
import Stripe from 'stripe';
import { bookings, BookingError } from '../lib/booking.js';

const slot = '2027-03-29T11:00:00.000Z';
const testTime = Date.parse('2027-03-27T23:15:00Z');
const buyer = 'guest@example.com';
const host = 'support@nogoon.io';

// No external dependencies in these tests. The fake Redis models SET NX and
// the slot transition script atomically. Stripe only signs local fixtures.
function fixture() {
  let now = testTime;
  const store = new Map(), payments = new Map(), requests = [], sent = new Map();
  const env = {
    VERCEL_ENV: 'production', STRIPE_SECRET_KEY: 'sk_live_fixture', STRIPE_WEBHOOK_SECRET: 'whsec_fixture',
    UPSTASH_REDIS_REST_URL: 'https://example.invalid', UPSTASH_REDIS_REST_TOKEN: 'fixture', RESEND_API_KEY: 'fixture',
  };
  const redis = {
    async set(k, value, options = {}) {
      if (options.nx && store.has(k)) return null;
      store.set(k, value);
      return 'OK';
    },
    async get(k) { return store.get(k) ?? null; },
    async mget(...keys) { return keys.map(k => store.get(k) ?? null); },
    async incr(k) {
      const n = (store.get(k) || 0) + 1;
      store.set(k, n);
      return n;
    },
    async expire() { return 1; },
    async eval(script, [key], [id, status, next, exat]) {
      assert.match(script, /record.id ~= ARGV\[1\] or record.status ~= ARGV\[2\]/);
      assert.ok(exat * 1000 > now);
      const old = store.get(key);
      if (old?.id !== id || old.status !== status) return 0;
      if (next === 'delete') store.delete(key);
      else store.set(key, JSON.parse(next));
      return 1;
    },
  };
  const sessions = {
    async create(params, options) {
      requests.push({ params, options });
      const id = 'cs_fixture_' + requests.length;
      const session = {
        id, mode: params.mode, metadata: params.metadata, url: 'https://checkout.stripe.com/' + id, livemode: true,
        amount_total: 9900, currency: 'usd', status: 'open', payment_status: 'unpaid',
      };
      payments.set(id, session);
      return session;
    },
    async retrieve(id) { return payments.get(id); },
    async expire(id) {
      const session = payments.get(id);
      assert.equal(session.status, 'open');
      return Object.assign(session, { status: 'expired' });
    },
  };
  const stripe = { checkout: { sessions }, webhooks: new Stripe('sk_test_fixture').webhooks };
  const delivery = { failures: new Set(), calls: [] };
  async function send(url, options) {
    assert.equal(url, 'https://api.resend.com/emails');
    const key = options.headers['Idempotency-Key'];
    const payload = JSON.parse(options.body);
    delivery.calls.push(payload.to[0]);
    if (delivery.failures.has(payload.to[0])) return { ok: false };
    assert.ok(key);
    if (sent.has(key)) assert.deepEqual(sent.get(key), payload);
    sent.set(key, payload);
    return { ok: true };
  }
  const inject = options => bookings({ ...options, env, now: () => now, send });
  const service = inject({ redis, stripe });
  const session = () => [...payments.values()].at(-1);
  const pay = () => Object.assign(session(), {
    status: 'complete', payment_status: 'paid', customer_details: { email: buyer },
  });
  const token = () => requests.at(-1).params.success_url.split('#booking=')[1];

  function load(path) {
    const source = readFileSync(new URL('../api/' + path + '.js', import.meta.url), 'utf8')
      .replace(/^import .*$/gm, '').replace('export default ', '').replace('export const config', 'const config');
    return runInNewContext(source + '\nhandler', {
      process: { env }, Buffer, console: { error() {}, warn() {} },
      Stripe: class { constructor() { return stripe; } },
      Redis: class { constructor() { return redis; } static fromEnv() { return redis; } },
      bookings: inject, BookingError, clientIp: () => '192.0.2.1',
      crypto, reportPurchase: async () => ({ status: 'mock' }), phTrack: async () => {}, uuidFrom: value => value,
      fetch() { throw new Error('No external requests in tests'); },
    });
  }

  function response() {
    return {
      headers: {}, setHeader(k, v) { this.headers[k] = v; },
      status(n) { this.code = n; return this; },
      json(body) { this.body = body; return this; },
    };
  }
  const endpoint = load('booking'), webhook = load('webhook');
  async function request(body, type = 'application/json') {
    const req = { method: body === undefined ? 'GET' : 'POST', headers: { 'content-type': type }, body };
    const res = await endpoint(req, response());
    assert.match(res.headers['Cache-Control'], /no-store/);
    return res;
  }
  async function event(type, object, signed = true) {
    const payload = JSON.stringify({ id: 'evt_fixture', type: 'checkout.session.' + type, livemode: true, data: { object } });
    const signature = stripe.webhooks.generateTestHeaderString({ payload, secret: env.STRIPE_WEBHOOK_SECRET });
    const req = Readable.from([Buffer.from(payload)]);
    req.method = 'POST';
    req.headers = { 'stripe-signature': signed ? signature : 'invalid' };
    return webhook(req, response());
  }
  return {
    service, store, requests, sessions, sent, delivery, session, token, pay, env, request, event,
    advance(ms) { now += ms; },
  };
}

test('availability spans 30 days of UTC hours across DST and requires 31 minutes of notice', async () => {
  const f = fixture();
  const result = (await f.request()).body;
  assert.equal(result.slots.length, 720);
  assert.equal(result.slots[0], '2027-03-28T00:00:00.000Z');
  assert.equal(result.slots.at(-1), '2027-04-26T23:00:00.000Z');
  assert.equal(new Set(result.slots).size, 720);
  assert.equal(result.durationMinutes, 60);
  assert.equal(result.amount, 9900);
  assert.equal(result.currency, 'usd');
  f.advance(15 * 60000);
  assert.equal((await f.request()).body.slots[0], '2027-03-28T01:00:00.000Z');
  assert.equal((await f.request({ slot: result.slots[0] })).code, 409);
  assert.equal((await f.request({ slot: '2027-04-05T15:15:00.000Z' })).code, 409);
  assert.equal((await f.request({ slot: '2028-04-05T15:00:00.000Z' })).code, 409);
  assert.equal((await f.request({ slot }, 'text/plain')).code, 400);
  assert.equal((await f.request({ token: 'foo', slot })).code, 400);
  assert.equal(f.requests.length, 0);
});

test('preview and misconfigured deployments cannot sell or change a booking', async () => {
  const f = fixture();
  f.env.VERCEL_ENV = 'preview';
  assert.equal((await f.request()).body.slots.length, 0);
  assert.equal((await f.request({ slot })).code, 503);
  f.env.VERCEL_ENV = 'production';
  f.env.STRIPE_WEBHOOK_SECRET = '';
  assert.equal((await f.request()).body.slots.length, 0);
  assert.equal((await f.request({ slot })).code, 503);
  assert.equal(f.store.size, 0);
});

test('racing buyers get only one server-priced, one-off hosted checkout, with no secrets exposed', async () => {
  const f = fixture();
  const responses = await Promise.all([f.request({ slot, amount: 1, currency: 'eur' }), f.request({ slot })]);
  assert.deepEqual(responses.map(r => r.code).sort(), [200, 409]);
  assert.deepEqual(responses.find(r => r.code === 200).body, { url: f.session().url });
  assert.equal(f.requests.length, 1);
  const { params, options } = f.requests[0];
  assert.equal(params.mode, 'payment');
  assert.equal(params.line_items[0].price_data.unit_amount, 9900);
  assert.equal(params.line_items[0].price_data.currency, 'usd');
  assert.equal(params.line_items[0].quantity, 1);
  assert.equal(params.line_items[0].price_data.recurring, undefined);
  assert.equal(params.payment_method_types, undefined);
  assert.deepEqual(params.allowed_payment_method_types, ['card']);
  assert.equal(params.metadata.kind, 'setup_session');
  assert.equal(params.expires_at * 1000, testTime + 31 * 60000);
  assert.ok(options.idempotencyKey);
  assert.match(params.success_url, /^https:\/\/nogoon\.io\/session#booking=[a-f0-9]{64}$/);
  assert.equal(params.cancel_url, 'https://nogoon.io/session#cancelled=' + f.token());
  assert.doesNotMatch(JSON.stringify(params.metadata), new RegExp(f.token()));
  assert.ok(!(await f.service.availability()).slots.includes(slot));
  assert.deepEqual((await f.request({ token: f.token() })).body, { status: 'pending', slot, durationMinutes: 60 });
  assert.deepEqual(await f.service.status('0'.repeat(64)), { status: 'expired' });
  assert.equal(f.sent.size, 0);
});

test('signed webhook confirms once, separates guest/host email and ICS, and never issues software', async () => {
  const f = fixture();
  await f.service.start(slot);
  const paid = f.pay();
  assert.equal((await f.event('completed', paid, false)).code, 400);
  assert.equal(f.sent.size, 0);
  f.env.VERCEL_ENV = 'preview';
  assert.equal((await f.event('completed', paid)).code, 403);
  f.env.VERCEL_ENV = 'production';
  assert.equal((await f.event('completed', { ...paid, livemode: false })).code, 403);
  assert.equal((await f.event('completed', paid)).code, 200);
  assert.equal((await f.event('completed', paid)).code, 200);
  assert.equal(f.sent.size, 2);
  assert.equal(f.delivery.calls.length, 2);
  assert.ok([...f.store.keys()].every(key => key.startsWith('nogoon:setup:')));
  const result = await f.service.status(f.token());
  assert.equal(result.status, 'confirmed');
  assert.match(result.receipt, /^session_[0-9a-f]{24}$/);
  assert.equal((await f.service.status(f.token())).receipt, result.receipt);
  assert.equal(result.receipt.includes(f.token()), false);
  assert.match(result.meetingUrl, /^https:\/\/meet\.jit\.si\/[a-f0-9]{40}$/);
  assert.deepEqual([...f.sent.values()].flatMap(mail => mail.to).sort(), [buyer, host]);
  for (const mail of f.sent.values()) {
    assert.equal(mail.from, 'Nogoon <support@nogoon.io>');
    assert.ok(mail.text.includes(result.meetingUrl));
    assert.ok(!mail.text.includes(buyer));
    const ics = Buffer.from(mail.attachments[0].content, 'base64').toString();
    assert.match(ics, /DTSTART:20270329T110000Z\r\nDTEND:20270329T120000Z/);
    assert.ok(ics.includes(result.meetingUrl));
    assert.doesNotMatch(mail.text + ics, /sk_live|cs_fixture|NGON-|licen[cs]e/);
  }
  assert.ok(!(await f.service.availability()).slots.includes(slot));
});

test('payment verification binds the amount, currency, mode, state, reservation and Stripe session', async () => {
  const f = fixture();
  await f.service.start(slot);
  const paid = f.pay();
  for (const mismatch of [{ amount_total: 900 }, { currency: 'eur' }, { mode: 'subscription' },
    { status: 'open' }, { id: 'cs_other' }, { metadata: { kind: 'setup_session', booking_id: '0'.repeat(64) } }]) {
    assert.equal((await f.event('completed', { ...paid, ...mismatch })).code, 500);
  }
  assert.equal(f.sent.size, 0);
  assert.equal((await f.service.status(f.token())).status, 'confirmed');
  assert.equal(f.sent.size, 2);
});

test('unsettled payment holds time until async success, and failed delivery retries only missing receipts', async () => {
  const f = fixture();
  await f.service.start(slot);
  f.session().status = 'complete';
  assert.equal((await f.event('completed', f.session())).code, 200);
  f.advance(3600000);
  assert.ok(!(await f.service.availability()).slots.includes(slot));
  assert.equal(f.sent.size, 0);
  f.delivery.failures.add(buyer);
  assert.equal((await f.event('async_payment_succeeded', f.pay())).code, 500);
  assert.equal((await f.service.status(f.token())).status, 'confirmed');
  f.delivery.failures.clear();
  assert.equal((await f.event('async_payment_succeeded', f.session())).code, 200);
  assert.equal(f.sent.size, 2);
  assert.deepEqual(f.delivery.calls.sort(), [buyer, buyer, host]);
});

test('abandoned holds reopen only after Stripe expires them; stale events cannot free a new reservation', async () => {
  const f = fixture();
  await f.service.start(slot);
  const old = f.session(), token = f.token();
  f.advance(10 * 60000);
  const expire = f.sessions.expire;
  f.sessions.expire = async () => { throw new Error('offline'); };
  assert.ok(!(await f.service.availability()).slots.includes(slot));
  f.sessions.expire = expire;
  assert.ok((await f.service.availability()).slots.includes(slot));
  assert.equal(old.status, 'expired');
  await f.service.start(slot);
  assert.equal((await f.event('expired', old)).code, 200);
  assert.equal((await f.service.status(token)).status, 'expired');
  assert.ok(!(await f.service.availability()).slots.includes(slot));
  assert.equal((await f.event('async_payment_failed', f.session())).code, 200);
  assert.ok((await f.service.availability()).slots.includes(slot));
});

test('cancellation expires an open checkout; a race won by payment preserves the call', async () => {
  const f = fixture();
  await f.service.start(slot);
  assert.equal((await f.request({ cancel: f.token() })).body.status, 'expired');
  assert.equal(f.session().status, 'expired');
  await f.service.start(slot);
  f.sessions.expire = async () => { f.pay(); throw new Error('Already paid'); };
  assert.equal((await f.request({ cancel: f.token() })).body.status, 'confirmed');
  assert.ok(!(await f.service.availability()).slots.includes(slot));
});

test('Stripe errors release the bootstrap lock without exposing credentials or payment URLs', async () => {
  const f = fixture();
  f.sessions.create = async () => { throw new Error('private data'); };
  const res = await f.request({ slot });
  assert.equal(res.code, 503);
  assert.doesNotMatch(JSON.stringify(res.body), /private data/);
  assert.ok((await f.service.availability()).slots.includes(slot));
});

test('concurrent webhook and browser confirmation converge on one room and one delivery per recipient', async () => {
  const f = fixture();
  await f.service.start(slot);
  const [webhook, browser] = await Promise.all([f.event('completed', f.pay()), f.service.status(f.token())]);
  assert.equal(webhook.code, 200);
  assert.equal(browser.status, 'confirmed');
  assert.equal(f.sent.size, 2);
  assert.ok([...f.sent.values()].every(mail => mail.text.includes(browser.meetingUrl)));
});

test('legacy orders retain their own payment and license path, with no free key for unpaid sessions', async () => {
  const f = fixture();
  const order = { id: 'cs_legacy_fixture', payment_status: 'unpaid', amount_total: 900, currency: 'usd', metadata: {} };
  assert.equal((await f.event('completed', order)).code, 200);
  assert.equal(f.store.size, 0);
  order.payment_status = 'paid';
  assert.equal((await f.event('completed', order)).code, 200);
  assert.match(f.store.get('nogoon:session-license:' + order.id), /^NGON-/);
  assert.equal(f.store.get('nogoon:paid:' + order.id), '1');
  assert.ok([...f.store.keys()].every(key => !key.startsWith('nogoon:setup:')));
  assert.equal(f.sent.size, 0);
});

test('one client cannot temporarily hold every available session', async () => {
  const f = fixture();
  const { slots } = await f.service.availability();
  for (const slot of slots.slice(0, 3)) assert.equal((await f.request({ slot })).code, 200);
  assert.equal((await f.request({ slot: slots[3] })).code, 429);
  assert.equal(f.requests.length, 3);
  assert.ok(!JSON.stringify([...f.store.keys()]).includes('192.0.2.1'));
});
