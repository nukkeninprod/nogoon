import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import checkout from '../api/checkout.js';

test('Windows desktop receives a free activation URL and an explicit, non-payment session ID', async () => {
  for (const version of ['0.2.0', '0.2.1']) {
    const query = { json: '1', app: '1', os: 'win', app_version: version };
    const res = { setHeader() {}, status(n) { this.code = n; return this; }, json(value) { this.body = value; } };
    await checkout({ method: 'GET', query }, res);
    assert.equal(res.code, 200);
    assert.deepEqual(res.body, { url: 'https://nogoon.io/free', sessionId: 'free_desktop', free: true });
  }
});

test('legacy verification failures and reruns never increment successful install counters', async () => {
  globalThis.__legacyIncrements = 0;
  const fakeRedis = 'class Redis { async get(){return null;} async incr(){globalThis.__legacyIncrements++; return 1;} async expire(){} async lpush(){} async ltrim(){} }';
  const source = fs.readFileSync(new URL('../api/track.js', import.meta.url), 'utf8').replace("import { Redis } from '@upstash/redis';", fakeRedis)
    .replace("'../lib/posthog.js'", JSON.stringify(new URL('../lib/posthog.js', import.meta.url).href));
  const { default: handler } = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
  for (const query of [{ t: 'free', os: 'win', verify: 'fail' }, { t: 'free', os: 'win', rerun: '1' }]) {
    const res = { setHeader() {}, status(n) { this.code = n; return this; }, send(value) { this.body = value; } };
    await handler({ query, headers: {} }, res);
    assert.equal(res.code, 200); assert.equal(res.body, 'ok');
    assert.equal(globalThis.__legacyIncrements, 0);
  }
});
