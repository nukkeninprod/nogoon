import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import crypto from 'node:crypto';
import { FREE_KEY, FREE_SESSION } from '../lib/free.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');

// No external services or real device actions in these compatibility checks.
function fixture({ offline = false, order } = {}) {
  const values = new Map(), lookups = [], events = [], sent = [];
  class Redis {
    constructor() { if (offline) throw Error('offline'); }
    async get(k) { return values.get(k); }
    async set(k, value, options) {
      if (options?.nx && values.has(k)) return null;
      values.set(k, value);
      return 'OK';
    }
  }
  class Stripe {
    checkout = { sessions: { retrieve: async id => { lookups.push(id); return order; } } };
  }
  function load(name) {
    const source = read('api/' + name + '.js').replace(/^import .*$/gm, '').replace('export default ', '');
    const handler = runInNewContext(source + '\nhandler', {
      FREE_KEY, FREE_SESSION, Redis, Stripe, crypto,
      process: { env: { STRIPE_SECRET_KEY: 'mock', STRIPE_TEST_SECRET_KEY: 'mock' } },
      phTrack: async ({ event, properties }) => events.push({ event, properties }),
      fetch: async (_url, init) => { sent.push(JSON.parse(init.body)); return { ok: true }; },
    });
    return async (query, body) => {
      const res = {
        setHeader() {},
        status(code) { this.code = code; return this; },
        json(data) { this.body = structuredClone(data); },
      };
      await handler({ method: body ? 'POST' : 'GET', query, body }, res);
      return res;
    };
  }
  return {
    values, lookups, events, sent,
    activate: load('activate'), license: load('get-license'), poll: load('check-payment'), send: load('send-license'),
  };
}

test('the public code is reusable without a database, payment, email or purchase event', async () => {
  const f = fixture({ offline: true });
  const session = FREE_SESSION;
  assert.equal(FREE_KEY, 'NGON-FREE-FREE-FREE');
  assert.deepEqual((await f.license({ session })).body, { key: FREE_KEY, free: true });
  for (const details of [undefined, '1']) {
    assert.deepEqual((await f.poll({ session, details })).body, { paid: false, free: true, amount: 0 });
  }
  for (const key of [FREE_KEY, ' ' + FREE_KEY.toLowerCase() + ' ']) {
    assert.deepEqual((await f.activate({ key })).body, { ok: true, free: true });
    assert.deepEqual((await f.activate({}, { key })).body, { ok: true, free: true });
  }
  assert.equal((await f.send({}, { session, email: 'user@example.org' })).code, 400);
  assert.deepEqual(f.events.map(e => e.event), ['license_activated', 'license_activated']);
  assert.ok(f.events.every(e => e.properties.access === 'free'));
  assert.deepEqual(f.lookups, []);
  assert.deepEqual(f.sent, []);
});

test('a paid setup call cannot release a software key, mark a legacy payment or send a license email', async () => {
  const f = fixture({ order: { status: 'complete', payment_status: 'paid', metadata: { kind: 'setup_session' } } });
  const session = 'cs_live_setup';
  assert.equal((await f.license({ session })).code, 404);
  assert.equal((await f.poll({ session })).code, 404);
  assert.equal((await f.poll({ session, details: '1' })).code, 404);
  assert.equal((await f.send({}, { session, email: 'user@example.org' })).code, 404);
  assert.equal(f.values.size, 0);
  assert.deepEqual(f.sent, []);
});

test('historical paid orders still return the same single-use key, receipt and payment details', async () => {
  const f = fixture({ order: {
    status: 'complete', payment_status: 'paid', amount_total: 900, currency: 'usd', livemode: true,
  } });
  const session = 'cs_live_history';
  const { key } = (await f.license({ session })).body;
  assert.match(key, /^NGON(-[A-Z2-9]{4}){3}$/);
  assert.notEqual(key, FREE_KEY);
  assert.equal((await f.license({ session })).body.key, key);
  assert.deepEqual(f.lookups, [session]);
  assert.deepEqual((await f.poll({ session, details: '1' })).body,
    { paid: true, amount: 900, currency: 'usd', livemode: true });
  assert.equal((await f.poll({ session })).body.paid, true);
  assert.deepEqual(f.lookups, [session, session]);
  assert.equal((await f.send({}, { session, email: 'user@example.org' })).code, 200);
  assert.ok(f.sent[0].html.includes(key));
  assert.equal((await f.activate({ key })).code, 200);
  assert.equal((await f.activate({}, { key })).code, 200);
  assert.equal((await f.activate({ key })).code, 409);
  assert.equal((await f.activate({}, { key })).code, 409);
});

test('other sessions and mistyped keys cannot be mistaken for free access', async () => {
  const f = fixture({ order: { status: 'open', payment_status: 'unpaid' } });
  assert.equal((await f.license({ session: 'free_desktopX' })).code, 400);
  assert.equal((await f.poll({ session: 'free_desktopX' })).code, 400);
  assert.equal((await f.activate({ key: 'FREE' })).code, 400);
  assert.equal((await f.activate({}, { key: FREE_KEY.slice(0, -1) + 'X' })).code, 404);
  assert.equal((await f.license({ session: 'cs_test_pending' })).code, 402);
  assert.equal(f.values.size, 0);
  assert.deepEqual(f.events, []);
});

test('a setup call cannot be redeemed through a legacy script link', async () => {
  const source = read('api/go.js').replace(/^import .*$/gm, '').replace('export default ', '');
  const session = { payment_status: 'paid', metadata: { kind: 'setup_session' } };
  class Stripe {
    checkout = { sessions: { retrieve: async () => session } };
    get paymentIntents() { assert.fail('service payment touched'); }
  }
  const go = runInNewContext(source + '\nhandler', { Stripe, process: { env: {} } });
  for (const os of ['mac', 'win']) {
    const res = { status(code) { this.code = code; return this; }, send(value) { this.body = value; } };
    await go({ query: { s: 'cs_live_setup', os } }, res);
    assert.equal(res.code, 403);
    assert.match(res.body, /not a software order/);
  }
});

test('historical script links still deliver once and never create or charge an order', async () => {
  const source = read('api/go.js').replace(/^import .*$/gm, '').replace('export default ', '');
  for (const os of ['mac', 'win']) {
    const order = { payment_status: 'paid', payment_intent: 'pi_old' };
    const intent = { metadata: {} };
    const writes = [];
    class Stripe {
      checkout = { sessions: { retrieve: async () => order } };
      paymentIntents = {
        retrieve: async () => intent,
        update: async (id, patch) => { writes.push(id); Object.assign(intent, patch); },
      };
    }
    const go = runInNewContext(source + '\nhandler', {
      Stripe, process: { env: {}, cwd: () => '/mock' },
      join: (...parts) => parts.join('/'), readFileSync: path => path,
    });
    const res = { setHeader() {}, status(code) { this.code = code; return this; }, send(value) { this.body = value; } };
    const req = { query: { s: 'cs_live_history', os } };
    await go(req, res);
    assert.equal(res.code, 200);
    assert.equal(res.body, '/mock/public/' + (os === 'mac' ? 'go.sh' : 'go.ps1'));
    await go(req, res);
    assert.equal(res.code, 403);
    assert.deepEqual(writes, ['pi_old']);
  }
});

test('admin includes setup calls in revenue but keeps them out of software redemption counts', async () => {
  const source = read('api/admin.js').replace(/^import .*$/gm, '').replace('export default ', '');
  const orders = [
    { payment_status: 'paid', created: 1, amount_total: 900, payment_intent: 'software' },
    { payment_status: 'paid', created: 2, amount_total: 9900, payment_intent: 'call', metadata: { kind: 'setup_session' } },
  ];
  const checked = [];
  class Stripe {
    checkout = { sessions: { list: async () => ({ data: orders, has_more: false }) } };
    paymentIntents = { retrieve: async id => { checked.push(id); return { metadata: { redeemed: 'true' } }; } };
  }
  const admin = runInNewContext(source + '\nhandler', {
    Stripe, process: { env: { ADMIN_SECRET: 'mock' } },
  });
  const res = { setHeader() {}, status(code) { this.code = code; return this; }, json(data) { this.body = data; } };
  await admin({ headers: { 'x-admin-secret': 'mock' }, method: 'GET', query: {} }, res);
  assert.equal(res.code, 200);
  assert.deepEqual(checked, ['software']);
  const { summary, purchases, setup_sessions } = res.body;
  assert.equal(summary.total_revenue, 10800);
  assert.equal(summary.total_purchases, 2);
  assert.equal(summary.redeemed, 1);
  assert.equal(summary.not_redeemed, 0);
  assert.equal(purchases.length, 1);
  assert.equal(setup_sessions.length, 1);
});
