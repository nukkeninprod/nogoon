import test from 'node:test';
import assert from 'node:assert/strict';
import checkout from '../api/checkout.js';

function request(search, body) {
  const res = {
    headers: {},
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.value = value; },
    redirect(code, url) { this.code = code; this.url = url; },
  };
  checkout({
    method: body ? 'POST' : 'GET',
    url: '/api/checkout' + search,
    headers: { host: 'example.org', 'x-forwarded-host': 'example.org' },
    body,
  }, res);
  assert.match(res.headers['Cache-Control'], /no-store/);
  return res;
}

test('retired web checkout always redirects to the official free activation page', () => {
  for (const search of ['', '?test=1', '?hosted=1', '?app=1', '?url=https://example.org']) {
    const res = request(search);
    assert.equal(res.code, 303);
    assert.equal(res.url, 'https://nogoon.io/free');
  }
});

test('Mac releases, test builds and hosted fallback all receive free activation', () => {
  for (const flags of ['', '&test=1', '&hosted=1', '&hosted=1&test=1']) {
    const res = request('?app=1&json=1' + flags);
    assert.equal(res.code, 200);
    assert.deepEqual(res.value, { url: 'https://nogoon.io/free', sessionId: 'free_desktop', free: true });
  }
});

test('a stale Elements or hosted recovery request cannot reopen a paid checkout', () => {
  for (const hosted of [true, false]) {
    const res = request('?resume=1', { token: '11e17a1c-68db-4d37-bc89-30c078c945a0', hosted });
    assert.equal(res.code, 200);
    assert.deepEqual(res.value, { url: 'https://nogoon.io/free', sessionId: 'free_desktop', free: true });
  }
});

test('local preview only points to local activation and makes payment APIs unavailable', async () => {
  const { preview } = await import('../test-local.js');
  const res = {
    setHeader() {},
    writeHead(status, headers) { this.statusCode = status; this.headers = headers; },
    end(data) { this.body = data; },
  };
  await preview({ url: '/api/checkout' }, res);
  assert.equal(res.statusCode, 303);
  assert.equal(res.headers.Location, '/free');
  await preview({ url: '/api/checkout?app=1&json=1' }, res);
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).url, '/free');
  for (const url of ['/api/booking', '/api/go', '/%2e%2e%2fpackage.json']) {
    await preview({ url }, res);
    assert.equal(res.statusCode, 404);
  }
});
