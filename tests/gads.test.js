import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  reportPurchase, reconcile, checkHealth, loadRecord, saveRecord, recentRecords,
  dataManagerBody, googleAdsBody, readConfig, conversionFromSession, missingConfig, MAX_ATTEMPTS,
} from '../lib/gads.js';

const ENV = {
  GOOGLE_ADS_CUSTOMER_ID: '123-456-7890',
  GOOGLE_ADS_LOGIN_CUSTOMER_ID: '111-222-3333',
  GOOGLE_ADS_CONVERSION_ACTION_ID: '555000111',
  GOOGLE_ADS_DEVELOPER_TOKEN: 'dev-token',
  GOOGLE_ADS_CLIENT_ID: 'client',
  GOOGLE_ADS_CLIENT_SECRET: 'secret',
  GOOGLE_ADS_REFRESH_TOKEN: 'refresh',
};
const DM_SCOPE = 'https://www.googleapis.com/auth/datamanager';
const ADS_SCOPE = 'https://www.googleapis.com/auth/adwords';

function fakeRedis() {
  const store = new Map();
  const zset = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async set(k, v, opts = {}) { if (opts.nx && store.has(k)) return null; store.set(k, v); return 'OK'; },
    async del(k) { store.delete(k); },
    async mget(...keys) { return keys.map((k) => (store.has(k) ? store.get(k) : null)); },
    async zadd(_k, { score, member }) { zset.set(member, score); },
    async zrange(_k, start, stop) {
      return [...zset.entries()].sort((a, b) => b[1] - a[1]).slice(start, stop + 1).map((e) => e[0]);
    },
  };
}

const json = (status, body) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });

/** Fake Google: routes by URL, records every call. */
function fakeGoogle(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    const call = { url: String(url), headers: init.headers || {}, body: init.body && typeof init.body === 'string' ? JSON.parse(init.body) : null };
    calls.push(call);
    for (const [needle, reply] of Object.entries(routes)) {
      if (call.url.includes(needle)) return typeof reply === 'function' ? reply(call) : reply;
    }
    throw new Error(`unexpected request ${call.url}`);
  };
  return { fetchImpl, calls };
}

const session = (over = {}) => ({
  id: 'cs_live_abc',
  livemode: true,
  payment_status: 'paid',
  amount_total: 900,
  currency: 'usd',
  created: 1797000000,
  metadata: { gclid: 'GCLID123', country: 'US' },
  ...over,
});

test('config: IDs are normalised and the API version has a live default', () => {
  const cfg = readConfig(ENV);
  assert.equal(cfg.customerId, '1234567890');
  assert.equal(cfg.loginCustomerId, '1112223333');
  assert.equal(cfg.mode, 'auto');
  assert.notEqual(cfg.apiVersion, 'v20'); // v20 was switched off by Google
  assert.equal(readConfig({ ...ENV, GOOGLE_ADS_API_VERSION: 'v27' }).apiVersion, 'v27');
});

test('payloads: one click ID, Stripe session ID as transaction ID, session time', () => {
  const cfg = readConfig(ENV);
  const conv = conversionFromSession(session({ metadata: { gclid: 'G', wbraid: 'W', country: 'US' } }));
  const dm = dataManagerBody(cfg, conv);
  assert.deepEqual(dm.destinations[0], {
    operatingAccount: { accountType: 'GOOGLE_ADS', accountId: '1234567890' },
    productDestinationId: '555000111',
    loginAccount: { accountType: 'GOOGLE_ADS', accountId: '1112223333' },
  });
  assert.deepEqual(dm.events[0].adIdentifiers, { gclid: 'G' });
  assert.equal(dm.events[0].transactionId, 'cs_live_abc');
  assert.equal(dm.events[0].conversionValue, 9);
  assert.equal(dm.events[0].currency, 'USD');
  assert.equal(dm.events[0].eventTimestamp, new Date(1797000000 * 1000).toISOString());
  assert.equal(dm.validateOnly, false);

  const ads = googleAdsBody(cfg, conversionFromSession(session({ metadata: { wbraid: 'W' } })));
  assert.equal(ads.conversions[0].wbraid, 'W');
  assert.equal(ads.conversions[0].gclid, undefined);
  assert.equal(ads.conversions[0].orderId, 'cs_live_abc');
  assert.equal(ads.conversions[0].conversionAction, 'customers/1234567890/conversionActions/555000111');
  assert.match(ads.conversions[0].conversionDateTime, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\+00:00$/);
  assert.equal(ads.partialFailure, true);
});

test('sales that must not be sent are recorded as skipped, without calling Google', async () => {
  const google = fakeGoogle({});
  const redis = fakeRedis();
  const run = (s) => reportPurchase({ session: s, redis, env: ENV, fetchImpl: google.fetchImpl });

  assert.equal((await run(session({ id: 'cs_live_1', metadata: {} }))).reason, 'no_click_id');
  assert.equal((await run(session({ id: 'cs_test_2', livemode: false }))).reason, 'test_mode');
  // UK buyer, no consent collected: not sent.
  assert.equal((await run(session({ id: 'cs_live_3', metadata: { gclid: 'G', country: 'GB' } }))).reason, 'no_consent');
  assert.equal(google.calls.length, 0);
  // Same buyer with recorded consent: the upload is attempted (Google is
  // unreachable in this test, so the sale waits for a retry).
  const consented = await run(session({ id: 'cs_live_4', metadata: { gclid: 'G', country: 'GB', consent_ads: 'granted' } }));
  assert.equal(consented.status, 'retry');
  assert.equal(consented.error.kind, 'transient');
  assert.equal(google.calls.length, 1);
  assert.equal((await recentRecords(redis)).length, 4);
});

test('Data Manager API is used when the credential has its scope', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: `${ADS_SCOPE} ${DM_SCOPE}` }),
    'datamanager.googleapis.com/v1/events:ingest': json(200, { requestId: 'req-1' }),
  });
  const redis = fakeRedis();
  const rec = await reportPurchase({ session: session(), redis, env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(rec.status, 'sent');
  assert.equal(rec.api, 'datamanager');
  assert.equal(rec.requestId, 'req-1');
  assert.equal(rec.click, 'gclid');
  assert.equal(google.calls[1].headers.Authorization, 'Bearer tok');

  // A Stripe webhook retry does not send it twice.
  const again = await reportPurchase({ session: session(), redis, env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(again.status, 'sent');
  assert.equal(google.calls.length, 2);
});

test('Google Ads API is the fallback, on a current version, with the developer token', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: ADS_SCOPE }),
    ':uploadClickConversions': json(200, { results: [{ gclid: 'GCLID123' }] }),
  });
  const redis = fakeRedis();
  const rec = await reportPurchase({ session: session(), redis, env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(rec.status, 'confirmed');
  assert.equal(rec.api, 'googleads');
  const call = google.calls[1];
  assert.match(call.url, /googleads\.googleapis\.com\/v26\/customers\/1234567890:uploadClickConversions$/);
  assert.equal(call.headers['developer-token'], 'dev-token');
  assert.equal(call.headers['login-customer-id'], '1112223333');
});

test('when Data Manager refuses the credential, the Google Ads API is tried', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok' }), // scopes not reported
    'datamanager.googleapis.com': json(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'no', details: [{ reason: 'SERVICE_DISABLED' }] } }),
    ':uploadClickConversions': json(200, { results: [{}] }),
  });
  const rec = await reportPurchase({ session: session(), redis: fakeRedis(), env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(rec.status, 'confirmed');
  assert.equal(rec.api, 'googleads');
});

test('an expired refresh token keeps the sale waiting, without using up attempts', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(400, { error: 'invalid_grant', error_description: 'Token has been expired or revoked.' }),
  });
  const redis = fakeRedis();
  for (let i = 0; i < 3; i++) {
    const rec = await reportPurchase({ session: session(), redis, env: ENV, fetchImpl: google.fetchImpl });
    assert.equal(rec.status, 'retry');
    assert.equal(rec.error.code, 'invalid_grant');
    assert.equal(rec.attempts, 0);
  }
});

test('a switched-off Google Ads API version is named as such', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: ADS_SCOPE }),
    ':uploadClickConversions': { ok: false, status: 404, text: async () => '<!DOCTYPE html><title>Error 404</title>' },
  });
  const rec = await reportPurchase({ session: session(), redis: fakeRedis(), env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(rec.status, 'retry');
  assert.equal(rec.error.code, 'API_VERSION_GONE');
});

test('per-conversion rejections: click not found is retried a limited number of times, a duplicate is a success, a bad click is final', async () => {
  const partial = (name) => json(200, { partialFailureError: { code: 3, message: 'x', details: [{ errors: [{ errorCode: { conversionUploadError: name }, message: name }] }] } });
  const run = async (name, times = 1) => {
    const google = fakeGoogle({
      'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: ADS_SCOPE }),
      ':uploadClickConversions': partial(name),
    });
    const redis = fakeRedis();
    let rec;
    for (let i = 0; i < times; i++) rec = await reportPurchase({ session: session(), redis, env: ENV, fetchImpl: google.fetchImpl });
    return rec;
  };
  const once = await run('CLICK_NOT_FOUND');
  assert.equal(once.status, 'retry');
  assert.equal(once.attempts, 1);
  const exhausted = await run('CLICK_NOT_FOUND', MAX_ATTEMPTS);
  assert.equal(exhausted.status, 'failed');
  assert.equal((await run('CLICK_CONVERSION_ALREADY_EXISTS')).status, 'confirmed');
  assert.equal((await run('UNPARSEABLE_GCLID')).status, 'failed');
});

test('health: validate-only probe, no secrets in the report', async () => {
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: `${ADS_SCOPE} ${DM_SCOPE}` }),
    'datamanager.googleapis.com': (call) => { assert.equal(call.body.validateOnly, true); return json(200, { requestId: 'v' }); },
    ':uploadClickConversions': (call) => {
      assert.equal(call.body.validateOnly, true);
      return json(200, { partialFailureError: { code: 3, details: [{ errors: [{ errorCode: { conversionUploadError: 'UNPARSEABLE_GCLID' } }] }] } });
    },
  });
  const { health } = await checkHealth({ env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(health.ok, true);
  assert.equal(health.active_api, 'datamanager');
  assert.deepEqual(health.oauth.scopes, { datamanager: true, adwords: true });
  assert.equal(health.apis.googleads.ok, true); // only the fake click was refused
  const text = JSON.stringify(health);
  for (const secret of ['dev-token', 'refresh', 'secret', 'tok"']) assert.ok(!text.includes(secret));

  const broken = await checkHealth({ env: { ...ENV, GOOGLE_ADS_REFRESH_TOKEN: '' }, fetchImpl: google.fetchImpl });
  assert.equal(broken.health.ok, false);
  assert.deepEqual(broken.health.missing, ['GOOGLE_ADS_REFRESH_TOKEN']);
});

// ── Keyless sign-in (Vercel OIDC -> Google service account) ─────────────────

const PROVIDER = 'projects/1234/locations/global/workloadIdentityPools/vercel/providers/site';
const KEYLESS_ENV = {
  GOOGLE_ADS_CUSTOMER_ID: '123-456-7890',
  GOOGLE_ADS_CONVERSION_ACTION_ID: '555000111',
  GOOGLE_ADS_WIF_PROVIDER: PROVIDER,
  GOOGLE_ADS_SERVICE_ACCOUNT: 'uploader@example.iam.gserviceaccount.com',
};
const keylessGoogle = (extra = {}) => fakeGoogle({
  'sts.googleapis.com/v1/token': json(200, { access_token: 'federated' }),
  ':generateAccessToken': json(200, { accessToken: 'sa-token', expireTime: '2030-01-01T00:00:00Z' }),
  'datamanager.googleapis.com/v1/events:ingest': json(200, { requestId: 'req-k' }),
  ...extra,
});

test('keyless: no OAuth client or refresh token is needed', () => {
  assert.deepEqual(missingConfig(readConfig(KEYLESS_ENV)), []);
  // A full provider URL is accepted too.
  assert.equal(readConfig({ ...KEYLESS_ENV, GOOGLE_ADS_WIF_PROVIDER: `//iam.googleapis.com/${PROVIDER}` }).wifProvider, PROVIDER);
  // Half-configured keyless falls back to requiring the OAuth variables.
  assert.deepEqual(
    missingConfig(readConfig({ ...KEYLESS_ENV, GOOGLE_ADS_SERVICE_ACCOUNT: '' })),
    ['GOOGLE_ADS_CLIENT_ID', 'GOOGLE_ADS_CLIENT_SECRET', 'GOOGLE_ADS_REFRESH_TOKEN'],
  );
});

test('keyless: Vercel token is exchanged for a service account token, then the sale is sent', async () => {
  const google = keylessGoogle();
  const redis = fakeRedis();
  const asked = [];
  const oidc = async (audience) => { asked.push(audience); return 'vercel-oidc-jwt'; };
  const rec = await reportPurchase({ session: session(), redis, env: KEYLESS_ENV, fetchImpl: google.fetchImpl, oidc });
  assert.equal(rec.status, 'sent');
  assert.equal(rec.api, 'datamanager');

  assert.deepEqual(asked, [`https://iam.googleapis.com/${PROVIDER}`]);
  const [sts, imp, ingest] = google.calls;
  assert.match(sts.url, /sts\.googleapis\.com\/v1\/token$/);
  assert.equal(sts.body.audience, `//iam.googleapis.com/${PROVIDER}`);
  assert.equal(sts.body.subjectToken, 'vercel-oidc-jwt');
  assert.equal(sts.body.subjectTokenType, 'urn:ietf:params:oauth:token-type:jwt');
  assert.match(imp.url, /serviceAccounts\/uploader%40example\.iam\.gserviceaccount\.com:generateAccessToken$/);
  assert.equal(imp.headers.Authorization, 'Bearer federated');
  assert.deepEqual(imp.body.scope, [DM_SCOPE, ADS_SCOPE]);
  assert.equal(ingest.headers.Authorization, 'Bearer sa-token');
  // No call to the OAuth refresh endpoint.
  assert.ok(!google.calls.some((c) => c.url.includes('oauth2.googleapis.com')));
});

test('keyless: the manager account of the OAuth setup is not sent', async () => {
  // Production keeps GOOGLE_ADS_LOGIN_CUSTOMER_ID from the OAuth setup. The
  // service account is a direct user of the account, not of that manager.
  const env = { ...ENV, ...KEYLESS_ENV };
  const google = keylessGoogle({ ':uploadClickConversions': json(200, { results: [{}] }) });
  const redis = fakeRedis();
  await reportPurchase({ session: session(), redis, env, fetchImpl: google.fetchImpl, oidc: async () => 'jwt' });
  const ingest = google.calls.at(-1);
  assert.deepEqual(ingest.body.destinations[0], {
    operatingAccount: { accountType: 'GOOGLE_ADS', accountId: '1234567890' },
    productDestinationId: '555000111',
  });

  const adsOnly = keylessGoogle({ ':uploadClickConversions': json(200, { results: [{}] }) });
  await reportPurchase({ session: session({ id: 'cs_live_ads' }), redis, env: { ...env, GOOGLE_ADS_UPLOAD_API: 'googleads' }, fetchImpl: adsOnly.fetchImpl, oidc: async () => 'jwt' });
  assert.equal(adsOnly.calls.at(-1).headers['login-customer-id'], undefined);
  assert.equal(adsOnly.calls.at(-1).headers['developer-token'], 'dev-token');

  // The OAuth sign-in still sends it.
  const oauth = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: DM_SCOPE }),
    'datamanager.googleapis.com/v1/events:ingest': json(200, { requestId: 'r' }),
  });
  await reportPurchase({ session: session({ id: 'cs_live_oauth' }), redis, env: ENV, fetchImpl: oauth.fetchImpl });
  assert.equal(oauth.calls.at(-1).body.destinations[0].loginAccount.accountId, '1112223333');
});

test('keyless: each failing step is named, and the sale waits for a retry', async () => {
  const run = async (google, oidc = async () => 'jwt') => {
    const redis = fakeRedis();
    return reportPurchase({ session: session(), redis, env: KEYLESS_ENV, fetchImpl: google.fetchImpl, oidc });
  };
  const noToken = await run(keylessGoogle(), async () => { throw new Error('x-vercel-oidc-token header is missing'); });
  assert.equal(noToken.status, 'retry');
  assert.equal(noToken.error.code, 'KEYLESS_OIDC');
  assert.equal(noToken.error.kind, 'config');

  const badExchange = await run(keylessGoogle({
    'sts.googleapis.com/v1/token': json(400, { error: 'invalid_grant', error_description: 'The audience in ID Token does not match the expected audience.' }),
  }));
  assert.equal(badExchange.error.code, 'KEYLESS_STS:invalid_grant');
  assert.equal(badExchange.attempts, 0); // a setup problem does not use up attempts

  const notAllowed = await run(keylessGoogle({
    ':generateAccessToken': json(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Permission iam.serviceAccounts.getAccessToken denied' } }),
  }));
  assert.equal(notAllowed.error.code, 'KEYLESS_IMPERSONATE:PERMISSION_DENIED');
  assert.equal(notAllowed.status, 'retry');
});

test('keyless: falls back to the OAuth refresh token when keyless fails and one is configured', async () => {
  const google = keylessGoogle({
    'sts.googleapis.com/v1/token': json(400, { error: 'invalid_target' }),
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: DM_SCOPE }),
  });
  const redis = fakeRedis();
  const rec = await reportPurchase({ session: session(), redis, env: { ...ENV, ...KEYLESS_ENV }, fetchImpl: google.fetchImpl, oidc: async () => 'jwt' });
  assert.equal(rec.status, 'sent');
  assert.equal(google.calls.at(-1).headers.Authorization, 'Bearer tok');

  // Both broken: the keyless error is the one reported.
  const both = keylessGoogle({
    'sts.googleapis.com/v1/token': json(400, { error: 'invalid_target' }),
    'oauth2.googleapis.com/token': json(400, { error: 'invalid_grant' }),
  });
  const failed = await reportPurchase({ session: session({ id: 'cs_live_both' }), redis, env: { ...ENV, ...KEYLESS_ENV }, fetchImpl: both.fetchImpl, oidc: async () => 'jwt' });
  assert.equal(failed.error.code, 'KEYLESS_STS:invalid_target');
});

test('keyless: health says which sign-in is used and that the account is not shared yet', async () => {
  const ok = await checkHealth({ env: KEYLESS_ENV, fetchImpl: keylessGoogle().fetchImpl, oidc: async () => 'jwt' });
  assert.equal(ok.health.ok, true);
  assert.equal(ok.health.keyless, true);
  assert.equal(ok.health.oauth.method, 'keyless');
  assert.equal(ok.health.active_api, 'datamanager');
  assert.ok(!JSON.stringify(ok.health).includes('sa-token'));

  // Service account not yet added as a user of the Google Ads account.
  const denied = await checkHealth({
    env: KEYLESS_ENV,
    oidc: async () => 'jwt',
    fetchImpl: keylessGoogle({
      'datamanager.googleapis.com/v1/events:ingest': json(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'The caller does not have permission', details: [{ '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason: 'PERMISSION_DENIED', metadata: { field_path: 'destinations[0]' } }] } }),
    }).fetchImpl,
  });
  assert.equal(denied.health.ok, false);
  assert.equal(denied.health.oauth.ok, true);
  assert.equal(denied.health.apis.datamanager.code, 'PERMISSION_DENIED');
});

test('reconcile: reports missed sales, confirms earlier uploads, retries rejected ones, handles refunds', async () => {
  const redis = fakeRedis();
  const old = Math.floor(Date.now() / 1000) - 7200;
  // Uploaded 2 hours ago, Google has since accepted it.
  await saveRecord(redis, { id: 'cs_live_ok', status: 'sent', api: 'datamanager', requestId: 'req-ok', sent_ts: old, paid_ts: old, attempts: 0 });
  // Uploaded 2 hours ago, Google could not find the click yet.
  await saveRecord(redis, { id: 'cs_live_rej', status: 'sent', api: 'datamanager', requestId: 'req-rej', sent_ts: old, paid_ts: old, attempts: 0 });
  // Confirmed sale that has been refunded since.
  await saveRecord(redis, { id: 'cs_live_refunded', status: 'confirmed', api: 'datamanager', paid_ts: old, attempts: 0 });

  const sessions = [
    session({ id: 'cs_live_new' }),                 // webhook never reported it
    session({ id: 'cs_live_ok' }),
    session({ id: 'cs_live_rej' }),
    session({ id: 'cs_live_refunded' }),
    session({ id: 'cs_live_unpaid', payment_status: 'unpaid' }),
  ];
  const stripe = {
    checkout: { sessions: { list: async (p) => (p.payment_intent
      ? { data: [sessions[3]], has_more: false }
      : { data: sessions, has_more: false }) } },
    refunds: { list: async () => ({ data: [{ id: 're_1', status: 'succeeded', charge: 'ch_1' }], has_more: false }) },
    charges: { retrieve: async () => ({ id: 'ch_1', refunded: true, payment_intent: 'pi_1' }) },
  };
  const ingested = [];
  const google = fakeGoogle({
    'oauth2.googleapis.com/token': json(200, { access_token: 'tok', scope: DM_SCOPE }),
    'events:ingest': (call) => { if (!call.body.validateOnly) ingested.push(call.body.events[0]); return json(200, { requestId: 'req-new' }); },
    'requestId=req-ok': json(200, { requestStatusPerDestination: [{ requestStatus: 'SUCCESS' }] }),
    'requestId=req-rej': json(200, { requestStatusPerDestination: [{ requestStatus: 'FAILED', errorInfo: { errorCounts: [{ reason: 'PROCESSING_ERROR_REASON_CLICK_NOT_FOUND', recordCount: '1' }] } }] }),
  });

  const { health, summary } = await reconcile({ stripe, redis, env: ENV, fetchImpl: google.fetchImpl });
  assert.equal(health.ok, true);
  assert.equal(summary.checked, 4);
  assert.equal((await loadRecord(redis, 'cs_live_new')).status, 'sent');
  assert.equal((await loadRecord(redis, 'cs_live_ok')).status, 'confirmed');
  const rejected = await loadRecord(redis, 'cs_live_rej');
  assert.equal(rejected.status, 'retry');
  assert.equal(rejected.error.code, 'CLICK_NOT_FOUND');
  assert.equal(rejected.attempts, 1);
  assert.equal(await loadRecord(redis, 'cs_live_unpaid'), null);

  // The refund restated the sale to 0 under the same transaction ID.
  const refundEvent = ingested.find((e) => e.transactionId === 'cs_live_refunded');
  assert.equal(refundEvent.conversionValue, 0);
  assert.equal((await loadRecord(redis, 'cs_live_refunded')).refund.status, 'sent');
  assert.equal(summary.refunds_sent, 1);

  // Next run: the rejected sale is sent again, the refund is not repeated.
  ingested.length = 0;
  await reconcile({ stripe, redis, env: ENV, fetchImpl: google.fetchImpl });
  assert.deepEqual(ingested.map((e) => e.transactionId), ['cs_live_rej']);
});

// ── Attribution: /api/attr and /api/checkout ────────────────────────────────

async function loadHandler(path, replacements) {
  let source = fs.readFileSync(new URL(path, import.meta.url), 'utf8');
  for (const [from, to] of replacements) {
    assert.ok(source.includes(from), `${path} no longer contains: ${from}`);
    source = source.replace(from, to);
  }
  // A data: module cannot resolve a relative import.
  source = source.replace("'../lib/posthog.js'", JSON.stringify(new URL('../lib/posthog.js', import.meta.url).href));
  return (await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'))).default;
}

function fakeRes() {
  return {
    headers: {},
    setHeader(k, v) { this.headers[k] = v; },
    status(n) { this.code = n; return this; },
    json(v) { this.body = v; },
    redirect(code, url) { this.code = code; this.location = url; },
  };
}

const cookieOf = (res) => String(res.headers['Set-Cookie']).split(';')[0];
const decodeCookie = (res) => JSON.parse(Buffer.from(cookieOf(res).split('=')[1], 'base64url').toString('utf8'));

test('attr: the ad click is stored in a cookie and survives a later visit without one', async () => {
  const handler = await loadHandler('../api/attr.js', [[
    "import { Redis } from '@upstash/redis';",
    'class Redis { async get() { return null; } async set() { return "OK"; } }',
  ]]);
  const first = fakeRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4', 'x-vercel-ip-country': 'US' }, body: { gclid: 'GCLID123', landing_path: '/block-porn-permanently' } }, first);
  assert.match(String(first.headers['Set-Cookie']), /^ng_attr=[\w-]+; Max-Age=7776000; Path=\/; SameSite=Lax; Secure; HttpOnly$/);
  const a = decodeCookie(first);
  assert.equal(a.gclid, 'GCLID123');
  assert.equal(a.country, 'US');
  assert.ok(a.click_ts);

  // Two days later the same browser comes back from an organic search.
  const second = fakeRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '9.9.9.9', cookie: cookieOf(first) }, body: { referrer: 'https://www.google.com/' } }, second);
  const b = decodeCookie(second);
  assert.equal(b.gclid, 'GCLID123');
  assert.equal(b.click_ts, a.click_ts);
  assert.equal(b.referrer, 'https://www.google.com/');

  // gbraid / wbraid (iOS) are captured too.
  const third = fakeRes();
  await handler({ method: 'POST', headers: { 'x-forwarded-for': '1.2.3.4' }, body: { wbraid: 'WBRAID1' } }, third);
  assert.equal(decodeCookie(third).wbraid, 'WBRAID1');
});

test('checkout: click IDs reach Stripe metadata, the cookie wins over the IP record', async () => {
  const fakeStripe = 'class Stripe { constructor() { this.checkout = { sessions: { create: async (params) => { globalThis.__gadsCheckoutParams = params; return { id: "cs_test_x", url: "https://checkout.stripe.com/c/pay/cs_test_x" }; } } }; } }';
  const handler = await loadHandler('../api/checkout.js', [
    ["import Stripe from 'stripe';", fakeStripe],
    ["import { Redis } from '@upstash/redis';", 'class Redis { async get() { return globalThis.__gadsIpAttr || null; } }'],
  ]);
  const cookie = (obj) => 'ab_home=A; ng_attr=' + Buffer.from(JSON.stringify(obj)).toString('base64url');
  const call = async (headers) => {
    const res = fakeRes();
    await handler({ method: 'GET', url: '/api/checkout', query: {}, headers: { host: 'nogoon.io', 'x-forwarded-for': '1.2.3.4', ...headers } }, res);
    assert.equal(res.code, 303);
    return globalThis.__gadsCheckoutParams.metadata;
  };

  globalThis.__gadsIpAttr = { gclid: 'FROM_IP', utm_source: 'google' };
  let m = await call({ cookie: cookie({ gclid: 'FROM_COOKIE', gbraid: 'GB', click_ts: '2026-12-01T00:00:00.000Z' }), 'x-vercel-ip-country': 'CA' });
  assert.equal(m.gclid, 'FROM_COOKIE');
  assert.equal(m.gbraid, 'GB');
  assert.equal(m.attr_src, 'cookie');
  assert.equal(m.country, 'CA');
  assert.deepEqual(globalThis.__gadsCheckoutParams.payment_intent_data.metadata, m);

  // No cookie (desktop app) or a cookie without an ad click: the IP record is used.
  m = await call({});
  assert.equal(m.gclid, 'FROM_IP');
  assert.equal(m.attr_src, 'ip');
  m = await call({ cookie: cookie({ referrer: 'https://bing.com/' }) });
  assert.equal(m.gclid, 'FROM_IP');

  // Nothing known: no attribution keys at all.
  globalThis.__gadsIpAttr = null;
  m = await call({});
  assert.equal(m.gclid, undefined);
  assert.equal(m.attr_src, undefined);
  assert.equal(m.attr_ip, '1.2.3.4');
});
