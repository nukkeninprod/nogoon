// Server-side Google Ads purchase reporting.
//
// Every paid Stripe Checkout session gets one record in Redis that says what
// happened to its Google Ads conversion: accepted, confirmed by Google, waiting
// for a retry, or skipped and why. The Stripe webhook reports a purchase as
// soon as it is paid, and /api/gads-cron goes over recent sales every few
// hours. A purchase is therefore not lost when Google is unreachable, when a
// credential has expired, or when Google has not finished processing the ad
// click yet: it stays in "retry" until it goes through.
//
// Two Google APIs can carry the conversion:
//   - Data Manager API (events:ingest). Google's current API for offline
//     conversions. It has no yearly version sunset. Needs the OAuth scope
//     https://www.googleapis.com/auth/datamanager.
//   - Google Ads API (uploadClickConversions). The older route, kept as a
//     fallback. Its versions are switched off about a year after release, so
//     the version is configurable (GOOGLE_ADS_API_VERSION).
// In the default "auto" mode the code uses whichever one the credential allows.
//
// Two ways to sign in to Google:
//   - Keyless (preferred). The function proves it is this Vercel project with
//     Vercel's OIDC token, Google exchanges it (Workload Identity Federation)
//     for a short-lived token of a service account. Nothing is stored, so
//     nothing expires. Set GOOGLE_ADS_WIF_PROVIDER and
//     GOOGLE_ADS_SERVICE_ACCOUNT; neither is a secret.
//   - OAuth refresh token (GOOGLE_ADS_CLIENT_ID / _CLIENT_SECRET /
//     _REFRESH_TOKEN). Used when keyless is not configured, or as a fallback.

export const RECORD_PREFIX = 'nogoon:gads:conv:';
export const REFUND_PREFIX = 'nogoon:gads:refund:';
export const INDEX_KEY = 'nogoon:gads:index';
export const HEALTH_KEY = 'nogoon:gads:health';
export const MAX_ATTEMPTS = 10;

const RECORD_TTL = 60 * 60 * 24 * 120;
const DATAMANAGER_SCOPE = 'https://www.googleapis.com/auth/datamanager';
const ADWORDS_SCOPE = 'https://www.googleapis.com/auth/adwords';
const DEFAULT_ADS_API_VERSION = 'v26';
// Google asks to wait about 30 minutes before reading the outcome of an upload.
const VERIFY_AFTER_SECONDS = 40 * 60;

// Countries where Google requires the buyer's consent before ad data is sent
// (EEA, United Kingdom, Switzerland).
const CONSENT_REQUIRED = new Set([
  'AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU',
  'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES',
  'SE', 'IS', 'LI', 'NO', 'GB', 'CH',
]);

// Statuses that need no further upload attempt.
const SETTLED = new Set(['sent', 'confirmed', 'failed', 'skipped']);

const nowSeconds = () => Math.floor(Date.now() / 1000);
const digits = (v) => String(v || '').replace(/\D/g, '');

// ── Configuration ───────────────────────────────────────────────────────────

export function readConfig(env = process.env) {
  const mode = ['datamanager', 'googleads'].includes(env.GOOGLE_ADS_UPLOAD_API)
    ? env.GOOGLE_ADS_UPLOAD_API
    : 'auto';
  return {
    customerId: digits(env.GOOGLE_ADS_CUSTOMER_ID),
    loginCustomerId: digits(env.GOOGLE_ADS_LOGIN_CUSTOMER_ID),
    conversionActionId: digits(env.GOOGLE_ADS_CONVERSION_ACTION_ID),
    developerToken: env.GOOGLE_ADS_DEVELOPER_TOKEN || '',
    clientId: env.GOOGLE_ADS_CLIENT_ID || '',
    clientSecret: env.GOOGLE_ADS_CLIENT_SECRET || '',
    refreshToken: env.GOOGLE_ADS_REFRESH_TOKEN || '',
    // projects/<number>/locations/global/workloadIdentityPools/<pool>/providers/<provider>
    wifProvider: String(env.GOOGLE_ADS_WIF_PROVIDER || '').replace(/^(https:)?\/\/iam\.googleapis\.com\//, ''),
    serviceAccount: env.GOOGLE_ADS_SERVICE_ACCOUNT || '',
    apiVersion: /^v\d+$/.test(env.GOOGLE_ADS_API_VERSION || '')
      ? env.GOOGLE_ADS_API_VERSION
      : DEFAULT_ADS_API_VERSION,
    mode,
  };
}

/** Names of the required environment variables that are not set. */
export function missingConfig(cfg) {
  const required = {
    GOOGLE_ADS_CUSTOMER_ID: cfg.customerId,
    GOOGLE_ADS_CONVERSION_ACTION_ID: cfg.conversionActionId,
  };
  if (!hasKeyless(cfg)) {
    Object.assign(required, {
      GOOGLE_ADS_CLIENT_ID: cfg.clientId,
      GOOGLE_ADS_CLIENT_SECRET: cfg.clientSecret,
      GOOGLE_ADS_REFRESH_TOKEN: cfg.refreshToken,
    });
  }
  return Object.keys(required).filter((name) => !required[name]);
}

const hasKeyless = (cfg) => !!(cfg.wifProvider && cfg.serviceAccount);
const hasRefreshToken = (cfg) => !!(cfg.clientId && cfg.clientSecret && cfg.refreshToken);

// ── Errors ──────────────────────────────────────────────────────────────────
//
// kind tells the caller what to do with a failure:
//   config     credentials, access or request shape. Retry until fixed.
//   transient  network, rate limit, Google outage. Retry.
//   click      Google cannot match the click yet. Retry a limited number of times.
//   permanent  Google will never accept this conversion. Stop.
//   duplicate  Google already has this conversion. Counts as a success.

const DUPLICATE_CODES = /DUPLICATE_TRANSACTION_ID|DUPLICATE_GCLID|ALREADY_EXISTS|ORDER_ID_ALREADY_IN_USE|DUPLICATE_ORDER_ID|DUPLICATE_CLICK_CONVERSION/;
const PERMANENT_CODES = /INVALID_GCLID|INVALID_GBRAID|INVALID_WBRAID|UNPARSEABLE|EXPIRED|TOO_OLD|PRECEDES|INVALID_CLICK|FOR_CLICK|DENIED_CONSENT|NO_CONSENT|UNKNOWN_CONSENT/;
const CLICK_CODES = /CLICK_NOT_FOUND|TOO_RECENT|CONVERSION_NOT_FOUND|INVALID_EVENT/;

/** Classify an error code that concerns one conversion (not the whole request). */
export function classifyConversionCode(code) {
  const c = String(code || '').toUpperCase();
  if (DUPLICATE_CODES.test(c)) return 'duplicate';
  if (PERMANENT_CODES.test(c)) return 'permanent';
  return 'click';
}

function classifyRequestFailure(httpStatus, code) {
  if (httpStatus === 429 || httpStatus >= 500) return 'transient';
  const c = String(code || '').toUpperCase();
  if (DUPLICATE_CODES.test(c)) return 'duplicate';
  if (PERMANENT_CODES.test(c)) return 'permanent';
  if (CLICK_CODES.test(c)) return 'click';
  return 'config';
}

function fail(code, message, kind) {
  return { ok: false, error: { code: String(code || 'UNKNOWN'), message: String(message || '').slice(0, 300), kind } };
}

async function readBody(res) {
  const text = await res.text();
  try { return { json: JSON.parse(text), text }; } catch (e) { return { json: null, text }; }
}

/** Pull the most specific error code out of a Google API error body. */
export function googleErrorCode(json) {
  const err = json && json.error;
  if (!err) return { code: '', message: '' };
  if (typeof err === 'string') return { code: err, message: json.error_description || '' }; // OAuth
  let code = err.status || String(err.code || '');
  let message = err.message || '';
  for (const d of err.details || []) {
    if (Array.isArray(d.errors) && d.errors[0]) {              // Google Ads API failure
      const first = d.errors[0];
      const name = first.errorCode && Object.values(first.errorCode)[0];
      if (name) code = name;
      if (first.message) message = first.message;
    }
    if (Array.isArray(d.fieldViolations) && d.fieldViolations[0]) { // Data Manager bad request
      const v = d.fieldViolations[0];
      code = `${v.reason || code} (${v.field || 'request'})`;
      if (v.description) message = v.description;
    } else if (d.reason && !/^INVALID_ARGUMENT$/.test(d.reason)) {  // google.rpc.ErrorInfo
      code = d.reason;
    }
  }
  return { code, message };
}

// ── Signing in to Google ────────────────────────────────────────────────────

/**
 * The Vercel OIDC token of the running function. Asks for one whose audience
 * is the Google provider; if that exchange is unavailable, uses the function's
 * default token (the provider accepts both audiences).
 */
async function vercelOidcToken(audience) {
  const { getVercelOidcToken } = await import('@vercel/oidc');
  try {
    return await getVercelOidcToken({ audience });
  } catch (e) {
    return getVercelOidcToken();
  }
}

/** Keyless: Vercel OIDC token -> Google federated token -> service account token. */
async function getKeylessAccessToken(cfg, fetchImpl, oidc) {
  let subjectToken;
  try {
    subjectToken = await oidc(`https://iam.googleapis.com/${cfg.wifProvider}`);
  } catch (e) {
    return fail('KEYLESS_OIDC', e.message, 'config');
  }
  if (!subjectToken) return fail('KEYLESS_OIDC', 'No Vercel OIDC token for this function', 'config');

  const sts = await postJson('https://sts.googleapis.com/v1/token', {}, {
    audience: `//iam.googleapis.com/${cfg.wifProvider}`,
    grantType: 'urn:ietf:params:oauth:grant-type:token-exchange',
    requestedTokenType: 'urn:ietf:params:oauth:token-type:access_token',
    scope: 'https://www.googleapis.com/auth/cloud-platform',
    subjectTokenType: 'urn:ietf:params:oauth:token-type:jwt',
    subjectToken,
  }, fetchImpl);
  if (sts.networkError) return fail('NETWORK', sts.networkError, 'transient');
  if (!sts.okHttp || !sts.json || !sts.json.access_token) {
    const { code, message } = googleErrorCode(sts.json);
    return fail(`KEYLESS_STS:${code || `HTTP_${sts.status}`}`, message, sts.status >= 500 ? 'transient' : 'config');
  }

  const scopes = [DATAMANAGER_SCOPE, ADWORDS_SCOPE];
  const imp = await postJson(
    `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(cfg.serviceAccount)}:generateAccessToken`,
    { Authorization: `Bearer ${sts.json.access_token}` },
    { scope: scopes, lifetime: '900s' },
    fetchImpl,
  );
  if (imp.networkError) return fail('NETWORK', imp.networkError, 'transient');
  if (!imp.okHttp || !imp.json || !imp.json.accessToken) {
    const { code, message } = googleErrorCode(imp.json);
    return fail(`KEYLESS_IMPERSONATE:${code || `HTTP_${imp.status}`}`, message, imp.status >= 500 ? 'transient' : 'config');
  }
  return { ok: true, accessToken: imp.json.accessToken, scopes, method: 'keyless' };
}

async function getRefreshTokenAccessToken(cfg, fetchImpl) {
  let res;
  try {
    res = await fetchImpl('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: cfg.clientId,
        client_secret: cfg.clientSecret,
        refresh_token: cfg.refreshToken,
        grant_type: 'refresh_token',
      }),
    });
  } catch (e) {
    return fail('NETWORK', e.message, 'transient');
  }
  const { json } = await readBody(res);
  if (!res.ok || !json || !json.access_token) {
    const { code, message } = googleErrorCode(json);
    // invalid_grant = the refresh token expired or was revoked.
    return fail(code || `HTTP_${res.status}`, message, res.status >= 500 ? 'transient' : 'config');
  }
  return {
    ok: true,
    accessToken: json.access_token,
    scopes: String(json.scope || '').split(/\s+/).filter(Boolean),
    method: 'oauth',
  };
}

/**
 * A Google access token. Keyless when configured; the OAuth refresh token when
 * keyless is not configured, or when keyless fails and a refresh token exists.
 * A failure reports the keyless error, since that is the one to fix.
 */
export async function getAccessToken(cfg, fetchImpl = fetch, { oidc = vercelOidcToken } = {}) {
  if (!hasKeyless(cfg)) return getRefreshTokenAccessToken(cfg, fetchImpl);
  const keyless = await getKeylessAccessToken(cfg, fetchImpl, oidc);
  if (keyless.ok || !hasRefreshToken(cfg)) return keyless;
  const fallback = await getRefreshTokenAccessToken(cfg, fetchImpl);
  return fallback.ok ? fallback : keyless;
}

/** Which APIs to try, in order, for a credential with these scopes. */
export function apisFor(cfg, scopes = []) {
  if (cfg.mode !== 'auto') return [cfg.mode];
  const unknown = scopes.length === 0;
  const list = [];
  if (unknown || scopes.includes(DATAMANAGER_SCOPE)) list.push('datamanager');
  if ((unknown || scopes.includes(ADWORDS_SCOPE)) && cfg.developerToken) list.push('googleads');
  return list.length ? list : ['datamanager'];
}

// ── Conversion payloads ─────────────────────────────────────────────────────

/** What we need from a Stripe Checkout session to report it. */
export function conversionFromSession(session) {
  const m = session.metadata || {};
  return {
    id: session.id,
    livemode: session.livemode !== false,
    gclid: m.gclid || '',
    gbraid: m.gbraid || '',
    wbraid: m.wbraid || '',
    value: (session.amount_total || 0) / 100,
    currency: String(session.currency || 'usd').toUpperCase(),
    // Session creation time: always after the ad click, and stable across retries.
    ts: session.created || nowSeconds(),
    country: String(m.country || session.customer_details?.address?.country || '').toUpperCase(),
    consent: m.consent_ads || '',
  };
}

/** Google accepts one click identifier per conversion. gclid wins. */
export function clickIdOf(conv) {
  if (conv.gclid) return { type: 'gclid', value: conv.gclid };
  if (conv.gbraid) return { type: 'gbraid', value: conv.gbraid };
  if (conv.wbraid) return { type: 'wbraid', value: conv.wbraid };
  return null;
}

export function consentMissing(conv) {
  return CONSENT_REQUIRED.has(conv.country) && conv.consent !== 'granted';
}

function adsDateTime(seconds) {
  const d = new Date(seconds * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ` +
    `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}+00:00`;
}

export function dataManagerBody(cfg, conv, { validateOnly = false, value = conv.value } = {}) {
  const click = clickIdOf(conv);
  const destination = {
    operatingAccount: { accountType: 'GOOGLE_ADS', accountId: cfg.customerId },
    productDestinationId: cfg.conversionActionId,
  };
  if (cfg.loginCustomerId && cfg.loginCustomerId !== cfg.customerId) {
    destination.loginAccount = { accountType: 'GOOGLE_ADS', accountId: cfg.loginCustomerId };
  }
  return {
    destinations: [destination],
    consent: { adUserData: 'CONSENT_GRANTED', adPersonalization: 'CONSENT_GRANTED' },
    events: [{
      adIdentifiers: { [click.type]: click.value },
      conversionValue: value,
      currency: conv.currency,
      eventTimestamp: new Date(conv.ts * 1000).toISOString(),
      transactionId: conv.id,
      eventSource: 'WEB',
    }],
    validateOnly,
  };
}

export function googleAdsBody(cfg, conv, { validateOnly = false } = {}) {
  const click = clickIdOf(conv);
  return {
    conversions: [{
      [click.type]: click.value,
      conversionAction: `customers/${cfg.customerId}/conversionActions/${cfg.conversionActionId}`,
      conversionDateTime: adsDateTime(conv.ts),
      conversionValue: conv.value,
      currencyCode: conv.currency,
      orderId: conv.id,
      consent: { adUserData: 'GRANTED' },
    }],
    partialFailure: true,
    validateOnly,
  };
}

// ── API calls ───────────────────────────────────────────────────────────────

async function postJson(url, headers, body, fetchImpl) {
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
  } catch (e) {
    return { networkError: e.message };
  }
  const { json, text } = await readBody(res);
  return { status: res.status, okHttp: res.ok, json, text };
}

function googleAdsHeaders(cfg, accessToken) {
  const headers = { Authorization: `Bearer ${accessToken}`, 'developer-token': cfg.developerToken };
  if (cfg.loginCustomerId) headers['login-customer-id'] = cfg.loginCustomerId;
  return headers;
}

function requestFailure(api, r, cfg) {
  if (r.networkError) return fail('NETWORK', r.networkError, 'transient');
  if (api === 'googleads' && r.status === 404) {
    return fail('API_VERSION_GONE', `Google Ads API ${cfg.apiVersion} is no longer served. Set GOOGLE_ADS_API_VERSION to a current version.`, 'config');
  }
  const { code, message } = googleErrorCode(r.json);
  const finalCode = code || `HTTP_${r.status}`;
  return fail(finalCode, message || (r.text || '').slice(0, 200), classifyRequestFailure(r.status, finalCode));
}

/** First per-conversion error of a Google Ads API partial failure, if any. */
function partialFailure(json) {
  const pf = json && json.partialFailureError;
  if (!pf) return null;
  const { code, message } = googleErrorCode({ error: pf });
  return { code: code || 'PARTIAL_FAILURE', message: message || pf.message || '' };
}

async function sendViaDataManager(cfg, accessToken, body, fetchImpl) {
  const r = await postJson('https://datamanager.googleapis.com/v1/events:ingest',
    { Authorization: `Bearer ${accessToken}` }, body, fetchImpl);
  if (!r.okHttp) return requestFailure('datamanager', r, cfg);
  // Accepted. Google matches the click afterwards; the outcome is read later
  // with requestStatus:retrieve.
  return { ok: true, api: 'datamanager', requestId: (r.json && r.json.requestId) || '', pending: !body.validateOnly };
}

async function sendViaGoogleAds(cfg, accessToken, path, body, fetchImpl) {
  const url = `https://googleads.googleapis.com/${cfg.apiVersion}/customers/${cfg.customerId}:${path}`;
  const r = await postJson(url, googleAdsHeaders(cfg, accessToken), body, fetchImpl);
  if (!r.okHttp) return requestFailure('googleads', r, cfg);
  const pf = partialFailure(r.json);
  if (pf) {
    const kind = classifyConversionCode(pf.code);
    if (kind === 'duplicate') return { ok: true, api: 'googleads', pending: false, duplicate: true };
    return fail(pf.code, pf.message, kind);
  }
  return { ok: true, api: 'googleads', pending: false };
}

/**
 * Send one conversion. Tries the preferred API, and moves to the other one only
 * when the first refuses the request for a credential or access reason.
 */
/**
 * The manager account ("login customer") is how the OAuth user reaches the
 * Google Ads account. The service account of the keyless sign-in is a direct
 * user of the account itself, and Google refuses a manager it is not part of.
 */
function accountFor(cfg, auth) {
  return auth && auth.method === 'keyless' ? { ...cfg, loginCustomerId: '' } : cfg;
}

export async function sendConversion(baseCfg, auth, conv, { validateOnly = false, fetchImpl = fetch, only } = {}) {
  const cfg = accountFor(baseCfg, auth);
  const apis = only ? [only] : apisFor(cfg, auth.scopes);
  let last = fail('NO_API', 'No Google API available for this credential.', 'config');
  const tried = {};
  for (const api of apis) {
    const res = api === 'datamanager'
      ? await sendViaDataManager(cfg, auth.accessToken, dataManagerBody(cfg, conv, { validateOnly }), fetchImpl)
      : await sendViaGoogleAds(cfg, auth.accessToken, 'uploadClickConversions', googleAdsBody(cfg, conv, { validateOnly }), fetchImpl);
    if (res.ok) return res;
    tried[api] = res.error.code;
    last = { ...res, api, tried };
    if (res.error.kind !== 'config') break;
  }
  return last;
}

/** Tell Google a reported purchase was refunded. */
export async function sendRefund(baseCfg, auth, conv, api, { fetchImpl = fetch } = {}) {
  const cfg = accountFor(baseCfg, auth);
  if (api === 'googleads') {
    const body = {
      conversionAdjustments: [{
        adjustmentType: 'RETRACTION',
        conversionAction: `customers/${cfg.customerId}/conversionActions/${cfg.conversionActionId}`,
        orderId: conv.id,
        adjustmentDateTime: adsDateTime(nowSeconds()),
      }],
      partialFailure: true,
    };
    return sendViaGoogleAds(cfg, auth.accessToken, 'uploadConversionAdjustments', body, fetchImpl);
  }
  // Data Manager API: an event with a transaction ID Google already has
  // restates that conversion's value. A refunded sale is restated to 0.
  return sendViaDataManager(cfg, auth.accessToken, dataManagerBody(cfg, conv, { value: 0 }), fetchImpl);
}

/** Read what Google did with a Data Manager upload. */
export async function readRequestStatus(auth, requestId, fetchImpl = fetch) {
  let res;
  try {
    res = await fetchImpl(
      `https://datamanager.googleapis.com/v1/requestStatus:retrieve?requestId=${encodeURIComponent(requestId)}`,
      { headers: { Authorization: `Bearer ${auth.accessToken}` } },
    );
  } catch (e) {
    return { state: 'unknown' };
  }
  const { json } = await readBody(res);
  if (!res.ok || !json) return { state: 'unknown' };
  const dest = (json.requestStatusPerDestination || [])[0] || {};
  const status = dest.requestStatus || '';
  if (status === 'SUCCESS') return { state: 'confirmed' };
  if (status === 'FAILED' || status === 'PARTIAL_SUCCESS') {
    const first = ((dest.errorInfo && dest.errorInfo.errorCounts) || [])[0] || {};
    const code = String(first.reason || 'PROCESSING_FAILED').replace(/^PROCESSING_ERROR_REASON_/, '');
    return { state: 'rejected', code };
  }
  return { state: 'processing' };
}

// ── Records ─────────────────────────────────────────────────────────────────

function parseStored(raw) {
  if (!raw) return null;
  if (typeof raw === 'string') { try { return JSON.parse(raw); } catch (e) { return null; } }
  return raw;
}

export async function loadRecord(redis, id) {
  return parseStored(await redis.get(RECORD_PREFIX + id));
}

export async function saveRecord(redis, rec) {
  await redis.set(RECORD_PREFIX + rec.id, JSON.stringify(rec), { ex: RECORD_TTL });
  await redis.zadd(INDEX_KEY, { score: rec.paid_ts || rec.first_ts || nowSeconds(), member: rec.id });
  return rec;
}

export async function recentRecords(redis, limit = 50) {
  const ids = await redis.zrange(INDEX_KEY, 0, limit - 1, { rev: true });
  if (!ids || !ids.length) return [];
  const raws = await redis.mget(...ids.map((id) => RECORD_PREFIX + id));
  return raws.map(parseStored).filter(Boolean);
}

function applyFailure(rec, error) {
  rec.error = { code: error.code, message: error.message, kind: error.kind };
  if (error.kind === 'permanent') {
    rec.status = 'failed';
  } else if (error.kind === 'click') {
    rec.attempts = (rec.attempts || 0) + 1;
    rec.status = rec.attempts >= MAX_ATTEMPTS ? 'failed' : 'retry';
  } else {
    rec.status = 'retry'; // config or transient: keep trying, without using up attempts
  }
}

/**
 * Report one paid Checkout session to Google Ads and store the outcome.
 * Safe to call again for the same session: a settled record is returned as is.
 */
export async function reportPurchase({ session, redis, env = process.env, fetchImpl = fetch, auth = null, oidc }) {
  const conv = conversionFromSession(session);
  const now = nowSeconds();
  const existing = await loadRecord(redis, conv.id);
  if (existing && SETTLED.has(existing.status)) return existing;

  const click = clickIdOf(conv);
  const rec = {
    attempts: 0,
    first_ts: now,
    ...existing,
    id: conv.id,
    paid_ts: conv.ts,
    last_ts: now,
    value: conv.value,
    currency: conv.currency,
    country: conv.country,
    click: click ? click.type : '',
  };
  const skip = (reason) => saveRecord(redis, { ...rec, status: 'skipped', reason, error: null });

  if (!conv.livemode) return skip('test_mode');
  if (!click) return skip('no_click_id');
  if (consentMissing(conv)) return skip('no_consent');

  const cfg = readConfig(env);
  const missing = missingConfig(cfg);
  if (missing.length) {
    applyFailure(rec, { code: 'NOT_CONFIGURED', message: missing.join(', '), kind: 'config' });
    return saveRecord(redis, rec);
  }

  const token = auth || await getAccessToken(cfg, fetchImpl, { oidc });
  if (!token.ok) {
    applyFailure(rec, token.error);
    return saveRecord(redis, rec);
  }

  const res = await sendConversion(cfg, token, conv, { fetchImpl });
  if (res.ok) {
    rec.status = res.pending ? 'sent' : 'confirmed';
    rec.api = res.api;
    rec.requestId = res.requestId || '';
    rec.sent_ts = now;
    rec.error = null;
  } else {
    applyFailure(rec, res.error);
    rec.tried = res.tried || null;
  }
  return saveRecord(redis, rec);
}

// ── Health ──────────────────────────────────────────────────────────────────

// A syntactically plausible but fake click, used only with validateOnly.
const PROBE = {
  id: 'cs_probe_validate_only',
  livemode: true,
  gclid: 'nogoon-health-probe',
  gbraid: '',
  wbraid: '',
  value: 9,
  currency: 'USD',
  country: 'US',
  consent: '',
};

/**
 * Check, without recording anything at Google, that the credential works and
 * that each API accepts a request for the configured account and conversion
 * action. Returns no secret values.
 */
export async function checkHealth({ env = process.env, fetchImpl = fetch, oidc } = {}) {
  const cfg = readConfig(env);
  const missing = missingConfig(cfg);
  const out = {
    ts: nowSeconds(),
    mode: cfg.mode,
    api_version: cfg.apiVersion,
    missing,
    developer_token: !!cfg.developerToken,
    keyless: hasKeyless(cfg),
    oauth: { ok: false },
    apis: {},
    active_api: null,
    ok: false,
  };
  if (missing.length) {
    out.oauth = { ok: false, code: 'NOT_CONFIGURED', message: missing.join(', ') };
    return { health: out, auth: null };
  }

  const token = await getAccessToken(cfg, fetchImpl, { oidc });
  if (!token.ok) {
    out.oauth = { ok: false, code: token.error.code, message: token.error.message };
    return { health: out, auth: null };
  }
  out.oauth = {
    ok: true,
    method: token.method,
    scopes: {
      datamanager: token.scopes.includes(DATAMANAGER_SCOPE),
      adwords: token.scopes.includes(ADWORDS_SCOPE),
    },
  };

  const probe = { ...PROBE, ts: nowSeconds() - 60 };
  for (const api of apisFor(cfg, token.scopes)) {
    const res = await sendConversion(cfg, token, probe, { validateOnly: true, fetchImpl, only: api });
    if (res.ok) {
      out.apis[api] = { ok: true };
    } else {
      const { code, message, kind } = res.error;
      // A complaint about the fake click itself proves the request got past
      // authentication, account access and the conversion action.
      const aboutProbeClick = kind === 'permanent' || kind === 'click' || /gclid|click/i.test(code);
      out.apis[api] = aboutProbeClick ? { ok: true, note: code } : { ok: false, code, message };
    }
    if (out.apis[api].ok && !out.active_api) out.active_api = api;
  }
  out.ok = !!out.active_api;
  return { health: out, auth: token };
}

// ── Reconcile ───────────────────────────────────────────────────────────────

async function listAll(listFn, params, max = 500) {
  const items = [];
  let startingAfter;
  while (items.length < max) {
    const page = await listFn({ ...params, limit: 100, ...(startingAfter ? { starting_after: startingAfter } : {}) });
    items.push(...page.data);
    if (!page.has_more || !page.data.length) break;
    startingAfter = page.data[page.data.length - 1].id;
  }
  return items;
}

async function verifySent(rec, auth, redis, fetchImpl, now) {
  if (rec.api !== 'datamanager' || !rec.requestId) return 'kept';
  if (now - (rec.sent_ts || 0) < VERIFY_AFTER_SECONDS) return 'kept';
  const st = await readRequestStatus(auth, rec.requestId, fetchImpl);
  if (st.state === 'confirmed') {
    await saveRecord(redis, { ...rec, status: 'confirmed', error: null, last_ts: now });
    return 'confirmed';
  }
  if (st.state === 'rejected') {
    const kind = classifyConversionCode(st.code);
    if (kind === 'duplicate') {
      await saveRecord(redis, { ...rec, status: 'confirmed', error: null, last_ts: now });
      return 'confirmed';
    }
    const next = { ...rec, last_ts: now };
    applyFailure(next, { code: st.code, message: 'Rejected by Google after upload.', kind });
    await saveRecord(redis, next);
    return 'rejected';
  }
  return 'kept';
}

async function handleRefunds({ stripe, redis, cfg, auth, fetchImpl, since, now, summary }) {
  const refunds = await listAll((p) => stripe.refunds.list(p), { created: { gte: since } }, 200);
  for (const refund of refunds) {
    if (refund.status && refund.status !== 'succeeded') continue;
    if (await redis.get(REFUND_PREFIX + refund.id)) continue;
    const done = () => redis.set(REFUND_PREFIX + refund.id, '1', { ex: RECORD_TTL });

    const charge = typeof refund.charge === 'string' ? await stripe.charges.retrieve(refund.charge) : refund.charge;
    if (!charge || !charge.refunded || !charge.payment_intent) { await done(); continue; } // partial refund: sale kept
    const sessions = await stripe.checkout.sessions.list({ payment_intent: charge.payment_intent, limit: 1 });
    const session = sessions.data[0];
    if (!session) { await done(); continue; }

    const rec = await loadRecord(redis, session.id);
    if (!rec || rec.status === 'retry') {
      // Never reached Google: make sure it never does.
      const conv = conversionFromSession(session);
      await saveRecord(redis, {
        attempts: 0, first_ts: now, ...rec, id: conv.id, paid_ts: conv.ts, last_ts: now,
        value: conv.value, currency: conv.currency, country: conv.country,
        status: 'skipped', reason: 'refunded', error: null,
      });
      await done();
      continue;
    }
    if (rec.status === 'sent') continue;          // wait until Google has processed the sale
    if (rec.status !== 'confirmed' || !auth) { if (rec.status !== 'confirmed') await done(); continue; }

    const res = await sendRefund(cfg, auth, conversionFromSession(session), rec.api, { fetchImpl });
    const attempts = ((rec.refund && rec.refund.attempts) || 0) + 1;
    if (res.ok) {
      await saveRecord(redis, { ...rec, last_ts: now, refund: { status: 'sent', ts: now, attempts } });
      await done();
      summary.refunds_sent++;
    } else {
      const giveUp = res.error.kind === 'permanent' || attempts >= MAX_ATTEMPTS;
      await saveRecord(redis, { ...rec, last_ts: now, refund: { status: giveUp ? 'failed' : 'retry', ts: now, attempts, code: res.error.code } });
      if (giveUp) await done();
      summary.refunds_failed++;
    }
  }
}

/**
 * Go over recent sales: report the ones Google does not have yet, read the
 * outcome of earlier uploads, and pass refunds on. Called by the cron.
 */
export async function reconcile({ stripe, redis, env = process.env, fetchImpl = fetch, windowDays = 30, oidc }) {
  const now = nowSeconds();
  const since = now - windowDays * 86400;
  const summary = { checked: 0, reported: 0, confirmed: 0, rejected: 0, waiting: 0, refunds_sent: 0, refunds_failed: 0 };

  const { health, auth } = await checkHealth({ env, fetchImpl, oidc });
  await redis.set(HEALTH_KEY, JSON.stringify(health), { ex: RECORD_TTL });
  const cfg = readConfig(env);

  await handleRefunds({ stripe, redis, cfg, auth, fetchImpl, since, now, summary });

  const sessions = await listAll((p) => stripe.checkout.sessions.list(p), { created: { gte: since }, status: 'complete' });
  const paid = sessions.filter((s) => s.payment_status === 'paid');
  summary.checked = paid.length;

  for (const session of paid) {
    const rec = await loadRecord(redis, session.id);
    if (!rec || rec.status === 'retry') {
      const out = await reportPurchase({ session, redis, env, fetchImpl, auth, oidc });
      if (out.status === 'sent' || out.status === 'confirmed') summary.reported++;
      else if (out.status === 'retry') summary.waiting++;
    } else if (rec.status === 'sent' && auth) {
      const v = await verifySent(rec, auth, redis, fetchImpl, now);
      if (v === 'confirmed') summary.confirmed++;
      else if (v === 'rejected') summary.rejected++;
    }
  }
  return { health, summary };
}
