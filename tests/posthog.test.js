import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PH_KEY, capture, track, resolveDistinctId, idFromCookie, ipDistinctId, linkKey,
  linkVisitor, validVisitorId, uuidFrom, enabled,
} from '../lib/posthog.js';
import { createVisitorHandler } from '../api/visitor.js';

const VISITOR = '0193a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b';

function fakeRedis(initial = {}) {
  const data = new Map(Object.entries(initial));
  return { data, get: async (k) => data.get(k) ?? null, set: async (k, v) => { data.set(k, v); } };
}
function fakeRes() {
  return { code: 0, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
}
const cookieFor = (id) => `other=1; ph_${PH_KEY}_posthog=${encodeURIComponent(JSON.stringify({ distinct_id: id }))}`;

test('nothing is sent outside production', async () => {
  assert.equal(enabled(), false);
  let calls = 0;
  const sent = await capture({ distinctId: VISITOR, event: 'x', fetchImpl: async () => { calls++; return { ok: true }; } });
  assert.equal(sent, false);
  assert.equal(await track({ event: 'x', ip: '203.0.113.7', fetchImpl: async () => { calls++; } }), null);
  assert.equal(calls, 0);
});

test('visitor ids from the outside cannot carry our own prefixes', () => {
  assert.equal(validVisitorId(VISITOR), true);
  assert.equal(validVisitorId('ip:abcdef0123456789'), false);
  assert.equal(validVisitorId('stripe:cs_live_1'), false);
  assert.equal(validVisitorId(''), false);
  assert.equal(validVisitorId(undefined), false);
});

test('the browser cookie wins, then the visitor linked to the IP, then the IP itself', async () => {
  const redis = fakeRedis({ [linkKey('203.0.113.7')]: VISITOR });
  const browser = { headers: { cookie: cookieFor('0193ffff-aaaa-7bbb-8ccc-0123456789ab'), 'x-forwarded-for': '203.0.113.7' } };
  assert.deepEqual(await resolveDistinctId({ req: browser, redis }), { id: '0193ffff-aaaa-7bbb-8ccc-0123456789ab', via: 'cookie' });
  const app = { headers: { 'x-forwarded-for': '203.0.113.7, 10.0.0.1' } };
  assert.deepEqual(await resolveDistinctId({ req: app, redis }), { id: VISITOR, via: 'ip_link' });
  const unknown = { headers: { 'x-forwarded-for': '198.51.100.9' } };
  assert.deepEqual(await resolveDistinctId({ req: unknown, redis }), { id: ipDistinctId('198.51.100.9'), via: 'ip_hash' });
  assert.equal(await resolveDistinctId({ req: { headers: {} }, redis }), null);
});

test('a broken cookie or a Redis outage does not throw', async () => {
  assert.equal(idFromCookie({ headers: { cookie: `ph_${PH_KEY}_posthog=%7Bnot-json` } }), null);
  const down = { get: async () => { throw new Error('down'); } };
  const who = await resolveDistinctId({ req: { headers: { 'x-forwarded-for': '203.0.113.7' } }, redis: down });
  assert.equal(who.via, 'ip_hash');
});

test('capture sends the event with the visitor IP and never throws', async () => {
  let seen;
  const ok = await capture({
    force: true, distinctId: VISITOR, event: 'purchase', ip: '203.0.113.7', uuid: uuidFrom('purchase:cs_1'),
    properties: { revenue: 9, currency: 'USD', os: undefined, empty: '' },
    fetchImpl: async (url, init) => { seen = { url, body: JSON.parse(init.body) }; return { ok: true }; },
  });
  assert.equal(ok, true);
  assert.equal(seen.url, 'https://us.i.posthog.com/i/v0/e/');
  assert.equal(seen.body.api_key, PH_KEY);
  assert.equal(seen.body.distinct_id, VISITOR);
  assert.deepEqual(seen.body.properties, { revenue: 9, currency: 'USD', $lib: 'nogoon-server', $ip: '203.0.113.7' });
  assert.match(seen.body.uuid, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-8[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(uuidFrom('purchase:cs_1'), seen.body.uuid);
  assert.equal(await capture({ force: true, distinctId: VISITOR, event: 'x', fetchImpl: async () => { throw new Error('offline'); } }), false);
});

test('track resolves the person and says how it was matched', async () => {
  const redis = fakeRedis({ [linkKey('203.0.113.7')]: VISITOR });
  let body;
  const id = await track({
    force: true, redis, req: { headers: { 'x-forwarded-for': '203.0.113.7' } }, event: 'trial_started', properties: { os: 'mac' },
    fetchImpl: async (_u, init) => { body = JSON.parse(init.body); return { ok: true }; },
  });
  assert.equal(id, VISITOR);
  assert.equal(body.properties.matched_by, 'ip_link');
  assert.equal(body.properties.os, 'mac');
});

test('/api/visitor stores the link for the caller IP only', async () => {
  const redis = fakeRedis();
  const handler = createVisitorHandler(redis);
  const res = fakeRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7' }, body: { id: VISITOR } }, res);
  assert.deepEqual(res.body, { ok: true, stored: true });
  assert.equal(redis.data.get(linkKey('203.0.113.7')), VISITOR);

  const bad = fakeRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '203.0.113.7' }, body: { id: 'ip:forged-id-value' } }, bad);
  assert.equal(bad.code, 400);
  const get = fakeRes();
  await handler({ method: 'GET', headers: {} }, get);
  assert.equal(get.code, 405);
  assert.equal(await linkVisitor(redis, 'unknown', VISITOR), false);
});

// --- Windows trial, source, and the three pings of the Mac install script ---

import { windowsTrial, sourceOf, attributionForIp } from '../lib/posthog.js';

function trialRedis(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get: async (k) => data.get(k) ?? null,
    set: async (k, v, opts) => { if (opts?.nx && data.has(k)) return null; data.set(k, v); return 'OK'; },
    incr: async (k) => { const n = (data.get(k) || 0) + 1; data.set(k, n); return n; },
    expire: async () => 1,
  };
}
const winEvent = (over = {}) => ({
  event: 'install_success', mode: 'free', version: '0.2.0',
  client_id: '11111111-1111-4111-8111-111111111111', event_id: '22222222-2222-4222-8222-222222222222', ...over,
});

test('the source of a trial follows the same rules on Mac and Windows', async () => {
  assert.equal(sourceOf({ gclid: 'x', utm_source: 'newsletter' }), 'google_ads');
  assert.equal(sourceOf({ wbraid: 'x' }), 'google_ads');
  assert.equal(sourceOf({ utm_source: 'reddit' }), 'reddit');
  assert.equal(sourceOf({ referrer: 'https://www.google.com/search' }), 'google.com');
  assert.equal(sourceOf({}), 'direct');
  const redis = trialRedis({ 'nogoon:attr:ip:203.0.113.7': JSON.stringify({ gclid: 'G1', landing_path: '/' }) });
  assert.equal((await attributionForIp(redis, '203.0.113.7')).gclid, 'G1');
  assert.deepEqual(await attributionForIp(redis, 'unknown'), {});
  assert.deepEqual(await attributionForIp({ get: async () => { throw new Error('down'); } }, '203.0.113.7'), {});
});

test('a successful free install on Windows is reported as one trial_started', async () => {
  const redis = trialRedis({
    [linkKey('203.0.113.7')]: VISITOR,
    'nogoon:attr:ip:203.0.113.7': { gclid: 'G1', utm_campaign: 'porn blocker', landing_path: '/' },
  });
  const sent = [];
  const fetchImpl = async (_u, init) => { sent.push(JSON.parse(init.body)); return { ok: true }; };
  const req = { headers: { 'x-forwarded-for': '203.0.113.7' } };

  assert.equal(await windowsTrial({ force: true, req, redis, ip: '203.0.113.7', event: winEvent(), fetchImpl }), VISITOR);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].event, 'trial_started');
  assert.equal(sent[0].distinct_id, VISITOR);
  const p = sent[0].properties;
  assert.equal(p.os, 'win'); assert.equal(p.source, 'google_ads'); assert.equal(p.install, 'first');
  assert.equal(p.repeat_count, 0); assert.equal(p.matched_by, 'ip_link'); assert.equal(p.landing_path, '/');

  // The app retries the same event until the server acknowledges it.
  assert.equal(await windowsTrial({ force: true, req, redis, ip: '203.0.113.7', event: winEvent(), fetchImpl }), null);
  assert.equal(sent.length, 1);

  // A later trial from the same app profile is a repeat.
  await windowsTrial({ force: true, req, redis, ip: '203.0.113.7', event: winEvent({ event_id: '33333333-3333-4333-8333-333333333333' }), fetchImpl });
  assert.equal(sent[1].properties.install, 'repeat');
  assert.equal(sent[1].properties.repeat_count, 1);

  // Permanent installs, failures and other events are not trials.
  for (const e of [winEvent({ mode: 'permanent', event_id: '44444444-4444-4444-8444-444444444444' }), winEvent({ event: 'install_failed' }), winEvent({ event: 'app_open', mode: undefined })]) {
    assert.equal(await windowsTrial({ force: true, req, redis, ip: '203.0.113.7', event: e, fetchImpl }), null);
  }
  assert.equal(sent.length, 2);
});

test('a Redis outage does not lose the Windows trial or throw', async () => {
  const down = { get: async () => { throw new Error('down'); }, set: async () => { throw new Error('down'); }, incr: async () => { throw new Error('down'); }, expire: async () => {} };
  const sent = [];
  const id = await windowsTrial({ force: true, redis: down, ip: '203.0.113.7', req: { headers: { 'x-forwarded-for': '203.0.113.7' } }, event: winEvent(),
    fetchImpl: async (_u, init) => { sent.push(JSON.parse(init.body)); return { ok: true }; } });
  assert.equal(id, ipDistinctId('203.0.113.7'));
  assert.equal(sent[0].properties.source, 'direct');
  assert.equal(sent[0].properties.install, 'first');
});

test('/api/track: only the first ping of the install script is a trial', async () => {
  const fs = await import('node:fs');
  const source = fs.readFileSync(new URL('../api/track.js', import.meta.url), 'utf8')
    .replace("import { Redis } from '@upstash/redis';", 'class Redis { async get(){return null;} async incr(){return 1;} async expire(){} async zadd(){} async lpush(){} async ltrim(){} }')
    .replace("'../lib/posthog.js'", JSON.stringify(new URL('../lib/posthog.js', import.meta.url).href));
  const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  const seen = [];
  const realFetch = globalThis.fetch, realEnv = process.env.VERCEL_ENV;
  globalThis.fetch = async (_u, init) => { seen.push(JSON.parse(init.body)); return { ok: true }; };
  process.env.VERCEL_ENV = 'production';
  try {
    for (const query of [{ t: 'free', os: 'mac' }, { t: 'free', os: 'mac', rerun: '1' }, { t: 'free', os: 'mac', verify: 'fail' }, { t: 'paid', os: 'mac' }]) {
      const res = { setHeader() {}, status(n) { this.code = n; return this; }, send(v) { this.body = v; } };
      await handler({ query, headers: { 'x-forwarded-for': '203.0.113.9' } }, res);
      assert.equal(res.body, 'ok');
    }
  } finally { globalThis.fetch = realFetch; if (realEnv === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = realEnv; }
  assert.deepEqual(seen.map((e) => e.event), ['trial_started', 'trial_already_active', 'trial_install_failed']);
  assert.deepEqual(seen[0].properties.$set, { os: 'mac', has_trial: true });
  assert.equal(seen[1].properties.$set, undefined);
});

test('/api/track: the Mac app reports its own steps, and nothing else gets through', async () => {
  const fs = await import('node:fs');
  const calls = [];
  const source = fs.readFileSync(new URL('../api/track.js', import.meta.url), 'utf8')
    .replace("import { Redis } from '@upstash/redis';", 'class Redis { async get(){return null;} async set(){ globalThis.__redisWrites.push("set"); } async incr(){ globalThis.__redisWrites.push("incr"); return 1; } async expire(){} async zadd(){} async lpush(){ globalThis.__redisWrites.push("lpush"); } async ltrim(){} }')
    .replace("'../lib/posthog.js'", JSON.stringify(new URL('../lib/posthog.js', import.meta.url).href));
  const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(source + '\n// app').toString('base64'));
  const realFetch = globalThis.fetch, realEnv = process.env.VERCEL_ENV;
  globalThis.__redisWrites = [];
  globalThis.fetch = async (_u, init) => { calls.push(JSON.parse(init.body)); return { ok: true }; };
  process.env.VERCEL_ENV = 'production';
  const id = '6f1d2c3b-4a59-4e6f-8a7b-9c0d1e2f3a4b';
  try {
    for (const query of [
      { t: 'app', os: 'mac', e: 'app_open', v: '0.2.0', cid: 'c0ffee00-1111-4222-8333-444455556666', id },
      { t: 'app', os: 'mac', e: 'install_started', m: 'free' },
      { t: 'app', os: 'mac', e: 'install_success', m: 'permanent' },
      { t: 'app', os: 'mac', e: 'install_failed', m: 'free; drop', v: 'x'.repeat(40), id: 'not-a-uuid' },
      { t: 'app', os: 'mac', e: 'purchase' },
      { t: 'app', os: 'mac', e: '__proto__' },
      { t: 'app', os: 'mac', e: ['app_open', 'app_open'] },
      { t: 'app', os: 'win', e: 'app_open' },
      { t: 'app', os: 'mac' },
    ]) {
      const res = { setHeader() {}, status(n) { this.code = n; return this; }, send(v) { this.body = v; } };
      await handler({ query, headers: { 'x-forwarded-for': '203.0.113.9' } }, res);
      assert.equal(res.code, 200);
      assert.equal(res.body, 'ok');
    }
  } finally { globalThis.fetch = realFetch; if (realEnv === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = realEnv; }
  assert.deepEqual(calls.map((e) => e.event), ['app_open', 'app_install_started', 'app_install_success', 'app_install_failed']);
  assert.equal(calls[0].uuid, id);
  assert.deepEqual(
    { os: calls[0].properties.os, v: calls[0].properties.app_version, cid: calls[0].properties.app_client_id },
    { os: 'mac', v: '0.2.0', cid: 'c0ffee00-1111-4222-8333-444455556666' });
  assert.equal(calls[1].properties.mode, 'free');
  assert.equal(calls[2].properties.mode, 'permanent');
  // Malformed values are dropped, not passed on.
  assert.equal(calls[3].properties.mode, undefined);
  assert.equal(calls[3].properties.app_version, undefined);
  assert.notEqual(calls[3].uuid, 'not-a-uuid');
  // The admin counters (trials, sources, log) are never touched by app steps.
  assert.deepEqual(globalThis.__redisWrites.filter((w) => w !== 'set'), []);
  delete globalThis.__redisWrites;
});
