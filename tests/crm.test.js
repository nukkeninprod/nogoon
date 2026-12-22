import test from 'node:test';
import assert from 'node:assert/strict';
import { createCrm, COOKIE, LINK_TTL, SESSION_TTL, MAILBOX, customerId, messageHtml } from '../lib/crm.js';
import { page } from '../lib/crm-page.js';
import { FakeRedis, fakeStripe, fakeSession, SAMPLE_SESSIONS } from './crm-fakes.mjs';

const ORIGIN = 'https://nogoon.io';

function setup({ env, sessions = SAMPLE_SESSIONS, pageSize, sender = true } = {}) {
  const clock = { t: 1797000000000 };
  const now = () => clock.t;
  const redis = new FakeRedis(now);
  const sent = [];
  const mails = [];
  const mailer = { fail: false };
  const sendMessage = async (m) => { if (mailer.fail) throw new Error('mail service down'); mails.push(m); return `em_${mails.length}`; };
  const stripe = fakeStripe(sessions, { pageSize });
  const liveEnv = { VERCEL_ENV: 'production', CRM_ALLOWED_EMAILS: 'support@nogoon.io, Owner@nogoon.io', ...env };
  const handler = createCrm({ redis, stripe, now, env: liveEnv, sendEmail: async (m) => { sent.push(m); }, ...(sender ? { sendMessage } : {}) });
  async function call(method, action, { body, cookie, headers = {}, host = 'nogoon.io', ip = '203.0.113.7' } = {}) {
    const req = {
      method,
      url: '/api/crm' + (action ? `?a=${action}` : ''),
      headers: {
        host, 'x-real-ip': ip,
        ...(method === 'POST' ? { 'content-type': 'application/json', 'x-nogoon-crm': '1', origin: ORIGIN } : {}),
        ...(cookie ? { cookie } : {}),
        ...headers,
      },
      ...(method === 'POST' ? { body: body ?? {} } : {}),
    };
    for (const [k, v] of Object.entries(req.headers)) if (v === null) delete req.headers[k];
    const res = { headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, end(s) { this.text = s; } };
    await handler(req, res);
    const type = res.headers['content-type'] || '';
    return { status: res.statusCode, headers: res.headers, text: res.text, json: type.includes('json') ? JSON.parse(res.text) : null };
  }
  async function signIn(email = 'support@nogoon.io') {
    await call('POST', 'request', { body: { email } });
    const token = sent[sent.length - 1].link.split('#t=')[1];
    const res = await call('POST', 'verify', { body: { token } });
    return { token, res, cookie: (res.headers['set-cookie'] || '').split(';')[0] };
  }
  return { call, signIn, sent, mails, mailer, redis, stripe, clock, env: liveEnv };
}

test('a sign-in link goes only to an allowed address, and the answer never says which', async () => {
  const { call, sent } = setup();
  const stranger = await call('POST', 'request', { body: { email: 'someone@gmail.com' } });
  const allowed = await call('POST', 'request', { body: { email: ' SUPPORT@nogoon.io ' } });
  assert.deepEqual(stranger.json, { ok: true });
  assert.deepEqual(allowed.json, { ok: true });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, 'support@nogoon.io');
  assert.match(sent[0].link, /^https:\/\/nogoon\.io\/crm#t=[A-Za-z0-9_-]{43}$/);
});

test('with no allowed address configured, nobody can sign in', async () => {
  const { call, sent } = setup({ env: { CRM_ALLOWED_EMAILS: '' } });
  await call('POST', 'request', { body: { email: 'support@nogoon.io' } });
  assert.equal(sent.length, 0);
});

test('the link signs in once, with a locked-down cookie', async () => {
  const { call, signIn } = setup();
  const { token, res, cookie } = await signIn();
  assert.equal(res.status, 200);
  const set = res.headers['set-cookie'];
  assert.ok(set.startsWith(`${COOKIE}=`));
  for (const flag of ['HttpOnly', 'Secure', 'SameSite=Strict', 'Path=/api/crm', `Max-Age=${SESSION_TTL}`]) assert.ok(set.includes(flag), flag);

  assert.deepEqual((await call('GET', 'me', { cookie })).json, { email: 'support@nogoon.io' });
  const again = await call('POST', 'verify', { body: { token } });
  assert.equal(again.status, 400);
  assert.equal(again.headers['set-cookie'], undefined);
});

test('an expired or invented link is refused', async () => {
  const { call, sent, clock } = setup();
  await call('POST', 'request', { body: { email: 'support@nogoon.io' } });
  const token = sent[0].link.split('#t=')[1];
  clock.t += (LINK_TTL + 1) * 1000;
  assert.equal((await call('POST', 'verify', { body: { token } })).status, 400);
  assert.equal((await call('POST', 'verify', { body: { token: 'A'.repeat(43) } })).status, 400);
  assert.equal((await call('POST', 'verify', { body: { token: '../../etc' } })).status, 400);
});

test('nothing is readable or writable without a session', async () => {
  const { call } = setup();
  const id = customerId('ada@example.com');
  assert.equal((await call('GET', 'list')).status, 401);
  assert.equal((await call('GET', 'me')).status, 401);
  assert.equal((await call('POST', 'sync')).status, 401);
  assert.equal((await call('POST', 'update', { body: { id, status: 'closed' } })).status, 401);
  assert.equal((await call('GET', 'list', { cookie: `${COOKIE}=${'B'.repeat(43)}` })).status, 401);
});

test('a session ends at sign-out, at expiry, and when its address leaves the list', async () => {
  const a = setup();
  const s1 = await a.signIn();
  assert.equal((await a.call('POST', 'logout', { cookie: s1.cookie })).status, 200);
  assert.equal((await a.call('GET', 'me', { cookie: s1.cookie })).status, 401);

  const s2 = await a.signIn();
  a.clock.t += (SESSION_TTL + 1) * 1000;
  assert.equal((await a.call('GET', 'me', { cookie: s2.cookie })).status, 401);

  const b = setup();
  const s3 = await b.signIn();
  assert.equal((await b.call('GET', 'me', { cookie: s3.cookie })).status, 200);
  b.env.CRM_ALLOWED_EMAILS = 'owner@nogoon.io';
  assert.equal((await b.call('GET', 'me', { cookie: s3.cookie })).status, 401);
});

test('a write from another site is refused', async () => {
  const { call, signIn } = setup();
  const { cookie } = await signIn();
  const id = customerId('ada@example.com');
  await call('GET', 'list', { cookie });
  const body = { id, status: 'closed' };
  assert.equal((await call('POST', 'update', { cookie, body, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call('POST', 'update', { cookie, body, headers: { origin: null } })).status, 403);
  assert.equal((await call('POST', 'update', { cookie, body, headers: { 'x-nogoon-crm': null } })).status, 403);
  assert.equal((await call('POST', 'update', { cookie, body, headers: { 'content-type': 'text/plain' } })).status, 415);
  assert.equal((await call('POST', 'update', { cookie, body })).status, 200);
});

test('only the production site answers', async () => {
  const preview = setup({ env: { VERCEL_ENV: 'preview' } });
  assert.equal((await preview.call('GET', '')).status, 404);
  assert.equal((await preview.call('POST', 'request', { body: { email: 'support@nogoon.io' } })).status, 404);
  assert.equal(preview.sent.length, 0);
  const prod = setup();
  assert.equal((await prod.call('GET', '', { host: 'nogoon-abc123.vercel.app' })).status, 404);
  assert.equal((await prod.call('GET', '')).status, 200);
});

test('sign-in links are rate limited per address and per sender', async () => {
  const a = setup();
  for (let i = 0; i < 6; i++) await a.call('POST', 'request', { body: { email: 'support@nogoon.io' }, ip: `198.51.100.${i}` });
  assert.equal(a.sent.length, 3);
  a.clock.t += 901 * 1000;
  await a.call('POST', 'request', { body: { email: 'support@nogoon.io' } });
  assert.equal(a.sent.length, 4);

  const b = setup();
  for (let i = 0; i < 12; i++) await b.call('POST', 'request', { body: { email: i % 2 ? 'support@nogoon.io' : 'owner@nogoon.io' } });
  assert.equal(b.sent.length, 6); // 8 tries from one sender get through, 3 per address at most
});

test('customers are the paid, live Stripe sessions, one line per person', async () => {
  const { call, signIn } = setup();
  const { cookie } = await signIn();
  const { json } = await call('GET', 'list', { cookie });
  assert.deepEqual(json.customers.map((c) => c.email), ['alan@example.com', 'ada@example.com', 'grace@example.com']);
  const ada = json.customers.find((c) => c.email === 'ada@example.com');
  assert.equal(ada.purchases, 2);
  assert.equal(ada.amount, 1800);
  assert.equal(ada.status, 'new');
  const grace = json.customers.find((c) => c.email === 'grace@example.com');
  assert.equal(grace.platform, 'win');
  assert.equal(grace.country, 'CA');
  assert.equal(json.sync.error, false);
  assert.deepEqual(json.templates.map((t) => t.id), ['first', 'nudge', 'story', 'quote']);
  // The first message asks for nothing, and no template can be sent with a blank left in it.
  assert.doesNotMatch(json.templates[0].body, /review|quote|feedback/i);
  for (const t of json.templates) assert.doesNotMatch(t.subject + t.body, /\[|porn|goon(?!\b)/i);
});

test('video calls never add people or orders to the blocker review follow-up', async () => {
  const callDetails = { metadata: { kind: 'setup_session' }, amount_total: 9900 };
  const sessions = [
    fakeSession(1, 'ada@example.com'),
    fakeSession(2, 'ada@example.com', callDetails),
    fakeSession(3, 'call-only@example.com', callDetails),
  ];
  const { call, signIn } = setup({ sessions, pageSize: 1 });
  const { cookie } = await signIn();
  const { json } = await call('GET', 'list', { cookie });
  assert.equal(json.customers.length, 1);
  assert.equal(json.customers[0].email, 'ada@example.com');
  assert.equal(json.customers[0].purchases, 1);
  assert.equal(json.customers[0].amount, 900);
});

test('status and notes are saved, checked, and survive a new Stripe sync', async () => {
  const sessions = [...SAMPLE_SESSIONS];
  const { call, signIn, clock } = setup({ sessions });
  const { cookie } = await signIn();
  await call('GET', 'list', { cookie });
  const id = customerId('ada@example.com');

  assert.equal((await call('POST', 'update', { cookie, body: { id, status: 'won' } })).status, 400);
  assert.equal((await call('POST', 'update', { cookie, body: { id, notes: 'x'.repeat(4001) } })).status, 400);
  assert.equal((await call('POST', 'update', { cookie, body: { id: 'c_0000000000000000', status: 'closed' } })).status, 404);
  assert.equal((await call('POST', 'update', { cookie, body: { id: '../state', status: 'closed' } })).status, 400);

  const saved = await call('POST', 'update', { cookie, body: { id, status: 'contacted', notes: '<b>likes it</b>' } });
  assert.equal(saved.json.customer.status, 'contacted');
  assert.equal(saved.json.customer.contactedAt, clock.t);
  assert.equal(saved.json.customer.updatedBy, 'support@nogoon.io');

  sessions.push(fakeSession(9, 'new@example.com'));
  const after = await call('POST', 'sync', { cookie });
  assert.equal(after.json.customers.length, 4);
  const ada = after.json.customers.find((c) => c.id === id);
  assert.equal(ada.status, 'contacted');
  assert.equal(ada.notes, '<b>likes it</b>');
  assert.equal(ada.purchases, 2); // the same sessions read twice are not counted twice
});

test('Stripe is read page by page, then only the recent days; a Stripe outage keeps the saved list', async () => {
  const sessions = [...SAMPLE_SESSIONS];
  const { call, signIn, stripe, clock } = setup({ sessions, pageSize: 2 });
  const { cookie } = await signIn();
  assert.equal((await call('GET', 'list', { cookie })).json.customers.length, 3);
  assert.equal(stripe.calls.length, 3);
  assert.ok(stripe.calls.every((c) => c.status === 'complete'));
  assert.equal(stripe.calls[0].created, undefined);

  await call('GET', 'list', { cookie });
  assert.equal(stripe.calls.length, 3); // checked less than five minutes ago

  clock.t += 6 * 60 * 1000;
  await call('GET', 'list', { cookie });
  assert.equal(stripe.calls.at(-1).created.gte, sessions.at(-1).created - 3 * 86400);

  stripe.checkout.sessions.list = async () => { throw new Error('Stripe is down'); };
  const down = await call('POST', 'sync', { cookie });
  assert.equal(down.status, 200);
  assert.equal(down.json.sync.error, true);
  assert.equal(down.json.customers.length, 3);
});

test('the page loads nothing from outside and carries no customer data', async () => {
  const { call } = setup();
  const res = await call('GET', '');
  assert.equal(res.status, 200);
  const csp = res.headers['content-security-policy'];
  const nonce = /script-src 'nonce-([^']+)'/.exec(csp)[1];
  assert.ok(res.text.includes(`<script nonce="${nonce}">`));
  assert.ok(csp.includes("default-src 'none'") && csp.includes("frame-ancestors 'none'") && !csp.includes('unsafe'));
  assert.equal(res.headers['cache-control'], 'no-store');
  assert.match(res.headers['x-robots-tag'], /noindex/);
  assert.equal(res.headers['x-frame-options'], 'DENY');
  assert.ok(!/(src|href)="https?:/.test(res.text));
  assert.ok(!res.text.includes('innerHTML'));
  assert.ok(!res.text.includes('example.com'));
  assert.notEqual((await call('GET', '')).headers['content-security-policy'], csp); // a new nonce each time
});

// ── Sending from the CRM ─────────────────────────────────────────────────

const ADA = customerId('ada@example.com');
const pixelOf = (html) => (/src="([^"]*a=px[^"]*)"/.exec(html) || [])[1]?.replace(/&amp;/g, '&');
const tokenOf = (html) => new URL(pixelOf(html)).searchParams.get('t');
const MESSAGE = { subject: 'Quick question about your purchase', text: 'Hi,\n\nHow is it going?\n\nBruce' };

async function signedIn(opts) {
  const b = setup(opts);
  const { cookie } = await b.signIn();
  await b.call('GET', 'list', { cookie });
  return { ...b, cookie };
}

test('a pending follow-up keeps its date, notes and first contact across edits and sync', async () => {
  const { call, cookie, clock, mails } = await signedIn();
  const update = (patch) => call('POST', 'update', { cookie, body: { id: ADA, ...patch } });
  const first = await update({ status: 'contacted', notes: 'Waiting for a reply.' });
  clock.t += 86400000;
  const automatic = await update({ status: 'follow_up' });
  assert.equal(automatic.json.customer.followUpDate, new Date(first.json.customer.contactedAt + 4 * 86400000).toISOString().slice(0, 10));
  for (const date of ['2027-02-29', '2026-13-01', '2026-12-01T00:00:00Z', '<b>', 5, null]) {
    assert.equal((await update({ status: 'follow_up', followUpDate: date })).json.error, 'bad_follow_up_date');
  }
  const pending = await update({ status: 'follow_up', followUpDate: '2026-12-20' });
  assert.equal(pending.json.customer.followUpDate, '2026-12-20');
  await update({ followUpDate: '2026-12-21' });
  await update({ notes: 'Check the thread.' });
  const { json } = await call('POST', 'sync', { cookie });
  const c = json.customers.find((row) => row.id === ADA);
  assert.ok(json.statuses.includes('follow_up'));
  assert.equal(c.followUpDate, '2026-12-21');
  assert.equal(c.status, 'follow_up');
  assert.equal(c.notes, 'Check the thread.');
  assert.equal(c.contactedAt, first.json.customer.contactedAt);
  assert.equal(mails.length, 0);
});

test('recording an external reminder ends follow-up without sending or restarting the clock', async () => {
  const { call, cookie, clock, mails } = await signedIn();
  const update = (patch) => call('POST', 'update', { cookie, body: { id: ADA, ...patch } });
  const first = await update({ status: 'contacted' });
  clock.t += 4 * 86400000;
  const done = (await update({ followUpSent: true })).json.customer;
  assert.equal(done.status, 'contacted');
  assert.equal(done.contactedAt, first.json.customer.contactedAt);
  assert.equal(done.followedUpAt, clock.t);
  assert.equal(done.followUpDate, null);
  assert.equal((await update({ followUpSent: true })).status, 409);
  assert.equal((await update({ status: 'follow_up', followUpDate: '2026-12-25' })).status, 409);
  assert.equal(mails.length, 0);
});

test('replies, reviews, support and opt-outs clear dates and reject stale reminder actions', async () => {
  for (const status of ['replied', 'reviewed', 'support', 'closed']) {
    const { call, cookie, mails } = await signedIn();
    const update = (patch) => call('POST', 'update', { cookie, body: { id: ADA, ...patch } });
    const schedule = { status: 'follow_up', followUpDate: '2026-12-25' };
    assert.equal((await update(schedule)).status, 200);
    assert.equal((await update({ status })).json.customer.followUpDate, null);
    assert.equal((await update(schedule)).status, 409);
    assert.equal((await update({ followUpSent: true })).status, 409);
    assert.equal((await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE, reminder: true } })).status, 409);
    assert.equal(mails.length, 0);
  }
});

test('only a successful reminder completes follow-up and a second reminder is refused', async () => {
  const { call, cookie, clock, mailer, mails } = await signedIn();
  const send = (extra = {}) => call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE, reminder: true, ...extra } });
  await call('POST', 'update', { cookie, body: { id: ADA, status: 'follow_up', followUpDate: '2026-12-15' } });
  assert.equal((await send({ test: true })).status, 200);
  mailer.fail = true;
  assert.equal((await send()).status, 502);
  const list = await call('GET', 'list', { cookie });
  assert.equal(list.json.customers.find((c) => c.id === ADA).followUpDate, '2026-12-15');
  mailer.fail = false;
  const done = (await send()).json.customer;
  assert.equal(done.status, 'contacted');
  assert.equal(done.followUpDate, null);
  assert.equal(done.followedUpAt, clock.t);
  clock.t += 86400000;
  assert.equal((await send()).status, 409);
  assert.equal(mails.filter((m) => m.to === 'ada@example.com').length, 1);
});

test('a message goes to the customer once, is recorded, and a copy without the tracking image goes to the mailbox', async () => {
  const { call, cookie, mails } = await signedIn();
  const res = await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  assert.equal(res.status, 200);

  assert.equal(mails.length, 2);
  assert.equal(mails[0].to, 'ada@example.com');
  assert.equal(mails[0].subject, MESSAGE.subject);
  assert.equal(mails[0].text, MESSAGE.text);
  assert.match(pixelOf(mails[0].html), /^https:\/\/nogoon\.io\/api\/crm\?a=px&t=[A-Za-z0-9_-]{43}$/);
  assert.equal(mails[1].to, MAILBOX);
  assert.equal(pixelOf(mails[1].html), undefined);
  assert.ok(mails[1].text.includes('ada@example.com') && mails[1].text.includes(MESSAGE.text));

  const c = res.json.customer;
  assert.equal(c.status, 'contacted');
  assert.ok(c.contactedAt);
  assert.deepEqual(c.messages.map((m) => [m.subject, m.by, m.opens, m.openedAt]), [[MESSAGE.subject, 'support@nogoon.io', 0, null]]);
  // The tracking token never reaches the page.
  assert.ok(!res.text.includes(tokenOf(mails[0].html)));
  const list = await call('GET', 'list', { cookie });
  assert.ok(!list.text.includes(tokenOf(mails[0].html)));
  assert.equal(list.json.canSend, true);
});

test('sending needs a session and a same-site request', async () => {
  const { call, cookie, mails } = await signedIn();
  assert.equal((await call('POST', 'send', { body: { id: ADA, ...MESSAGE } })).status, 401);
  assert.equal((await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE }, headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE }, headers: { 'x-nogoon-crm': null } })).status, 403);
  assert.equal(mails.length, 0);
});

test('nothing is sent to an unknown customer, a "Do not contact" one, or with a broken message', async () => {
  const { call, cookie, mails } = await signedIn();
  const send = (body) => call('POST', 'send', { cookie, body });
  assert.equal((await send({ id: 'c_0000000000000000', ...MESSAGE })).json.error, 'unknown_customer');
  assert.equal((await send({ id: '../x', ...MESSAGE })).json.error, 'bad_id');
  assert.equal((await send({ id: ADA, subject: '', text: 'x' })).json.error, 'bad_subject');
  assert.equal((await send({ id: ADA, subject: 'a\nBcc: x@example.com', text: 'x' })).json.error, 'bad_subject');
  assert.equal((await send({ id: ADA, subject: 'x'.repeat(151), text: 'x' })).json.error, 'bad_subject');
  assert.equal((await send({ id: ADA, subject: 'x', text: '   ' })).json.error, 'bad_text');
  assert.equal((await send({ id: ADA, subject: 'x', text: 'y'.repeat(5001) })).json.error, 'bad_text');
  assert.equal((await send({ id: ADA, subject: 'x', text: 'Review us here: [review link]' })).json.error, 'placeholder');
  await call('POST', 'update', { cookie, body: { id: ADA, status: 'closed' } });
  const closed = await send({ id: ADA, ...MESSAGE });
  assert.equal(closed.status, 409);
  assert.equal(closed.json.error, 'do_not_contact');
  assert.equal(mails.length, 0);
});

test('a double click sends once, and a later reminder keeps the status the person chose', async () => {
  const { call, cookie, mails, clock } = await signedIn();
  const send = () => call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  assert.equal((await send()).status, 200);
  const again = await send();
  assert.equal(again.status, 409);
  assert.equal(again.json.error, 'just_sent');
  assert.equal(mails.filter((m) => m.to === 'ada@example.com').length, 1);

  await call('POST', 'update', { cookie, body: { id: ADA, status: 'replied', notes: 'Likes it.' } });
  clock.t += 61_000;
  const later = await send();
  assert.equal(later.status, 200);
  assert.equal(later.json.customer.status, 'replied');
  assert.equal(later.json.customer.notes, 'Likes it.');
  assert.equal(later.json.customer.messages.length, 2);
});

test('a support case can be written to and stays a support case', async () => {
  const { call, cookie, mails } = await signedIn();
  const list = await call('GET', 'list', { cookie });
  assert.ok(list.json.statuses.includes('support'));
  const set = await call('POST', 'update', { cookie, body: { id: ADA, status: 'support', notes: '[support] 2026-12-16\nissue: install failed' } });
  assert.equal(set.status, 200);
  const sent = await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  assert.equal(sent.status, 200);
  assert.equal(sent.json.customer.status, 'support');
  assert.equal(sent.json.customer.notes, '[support] 2026-12-16\nissue: install failed');
  assert.equal(mails.filter((m) => m.to === 'ada@example.com').length, 1);
  assert.match(page('n'), /support: 'Support case'/);
});

test('when the mail service refuses, nothing is recorded and the person can try again', async () => {
  const { call, cookie, mails, mailer, redis } = await signedIn();
  mailer.fail = true;
  const res = await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  assert.equal(res.status, 502);
  assert.equal(res.json.error, 'send_failed');
  assert.equal(await redis.hget('nogoon:crm:state', ADA), null);
  assert.deepEqual(await redis.hgetall('nogoon:crm:px'), {});
  mailer.fail = false;
  assert.equal((await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } })).status, 200);
  assert.equal(mails[0].to, 'ada@example.com');
});

test('a test message goes to the person signed in and changes nothing', async () => {
  const { call, cookie, mails } = await signedIn();
  const res = await call('POST', 'send', { cookie, body: { test: true, ...MESSAGE } });
  assert.deepEqual(res.json, { ok: true, test: true, to: 'support@nogoon.io' });
  assert.equal(mails.length, 1);
  assert.equal(mails[0].to, 'support@nogoon.io');
  assert.equal(mails[0].subject, '[Test] ' + MESSAGE.subject);
  assert.equal(pixelOf(mails[0].html), undefined);
  const list = await call('GET', 'list', { cookie });
  assert.ok(list.json.customers.every((c) => c.status === 'new' && c.messages.length === 0));
});

test('without a mail service plugged in, the CRM says it cannot send', async () => {
  const { call, cookie } = await signedIn({ sender: false });
  const res = await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  assert.equal(res.status, 503);
  assert.equal(res.json.error, 'sending_off');
  assert.equal((await call('GET', 'list', { cookie })).json.canSend, false);
});

test('sending is capped per person per hour', async () => {
  const sessions = Array.from({ length: 31 }, (_, i) => fakeSession(i + 1, `buyer${i}@example.com`));
  const { call, cookie, mails } = await signedIn({ sessions });
  let last;
  for (let i = 0; i < 31; i++) last = await call('POST', 'send', { cookie, body: { id: customerId(`buyer${i}@example.com`), ...MESSAGE } });
  assert.equal(last.status, 429);
  assert.equal(mails.filter((m) => m.to !== MAILBOX).length, 30);
});

test('the tracking image counts opens of a real message only, and always answers the same', async () => {
  const { call, cookie, mails, redis, clock } = await signedIn();
  await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  const token = tokenOf(mails[0].html);
  const px = (t, opts) => call('GET', 'px&t=' + t, opts);

  clock.t += 3_600_000;
  const firstOpen = clock.t;
  const hit = await px(token);            // no cookie: this is the customer's mail app
  assert.equal(hit.status, 200);
  assert.equal(hit.headers['content-type'], 'image/gif');
  assert.match(hit.headers['cache-control'], /no-store/);
  assert.equal(hit.headers['set-cookie'], undefined);
  clock.t += 5_000;
  await px(token);

  const unknown = await px('A'.repeat(43));
  const junk = await px('../../etc');
  for (const r of [unknown, junk]) {
    assert.equal(r.status, 200);
    assert.deepEqual(r.text, hit.text);
    assert.deepEqual(r.headers, hit.headers);
  }
  assert.deepEqual(Object.keys(await redis.hgetall('nogoon:crm:px')), [token]);

  const list = await call('GET', 'list', { cookie });
  const m = list.json.customers.find((c) => c.id === ADA).messages[0];
  assert.equal(m.opens, 2);
  assert.equal(m.openedAt, firstOpen);
});

test('opens stop being counted past the cap, and a flood from one sender is ignored', async () => {
  const { call, cookie, mails, redis } = await signedIn();
  await call('POST', 'send', { cookie, body: { id: ADA, ...MESSAGE } });
  const token = tokenOf(mails[0].html);
  for (let i = 0; i < 70; i++) await call('GET', 'px&t=' + token, { ip: '198.51.100.9' });
  assert.equal(Number(await redis.hget('nogoon:crm:px', token)), 50);   // 60 allowed through per sender, 50 counted
  for (let i = 0; i < 5; i++) await call('GET', 'px&t=' + token, { ip: '198.51.100.' + (20 + i) });
  assert.equal(Number(await redis.hget('nogoon:crm:px', token)), 50);
});

test('the tracking image also follows the production-only rule', async () => {
  const { call } = setup();
  assert.equal((await call('GET', 'px&t=' + 'A'.repeat(43), { host: 'nogoon-git-x.vercel.app' })).status, 404);
});

test('a message is escaped before it becomes HTML', () => {
  const html = messageHtml('Hi <b>you</b> & "them"\nsecond line\n\n<script>alert(1)</script>', 'https://nogoon.io/api/crm?a=px&t=abc');
  assert.ok(!html.includes('<b>') && !html.includes('<script>'));
  assert.ok(html.includes('Hi &lt;b&gt;you&lt;/b&gt; &amp; &quot;them&quot;<br>second line'));
  assert.ok(html.includes('src="https://nogoon.io/api/crm?a=px&amp;t=abc"'));
  assert.equal((html.match(/<img /g) || []).length, 1);
  assert.equal((messageHtml('x').match(/<img /g) || []).length, 0);
});

// ── Assistant keys ───────────────────────────────────────────────────────
const KEY = 'k'.repeat(43);
const AGENT_ENV = { CRM_AGENT_KEYS: `claude:${KEY}, chatgpt:${'g'.repeat(43)}, weak:short` };
const asAgent = (key = KEY, extra = {}) => ({ headers: { authorization: `Bearer ${key}`, origin: null, ...extra } });

test('an assistant key reads the list and files a customer, under its own name', async () => {
  const { call, redis } = setup({ env: AGENT_ENV });
  const list = await call('GET', 'list', asAgent());
  assert.equal(list.status, 200);
  assert.equal(list.json.me, 'agent:claude');
  assert.ok(list.json.customers.length > 0);

  const set = await call('POST', 'update', { ...asAgent(), body: { id: ADA, status: 'support', notes: '[support] 2026-12-16' } });
  assert.equal(set.status, 200);
  assert.equal(set.json.customer.status, 'support');
  assert.equal(JSON.parse(await redis.hget('nogoon:crm:state', ADA)).updatedBy, 'agent:claude');
  const last = JSON.parse(redis.data.get('nogoon:crm:log')[0]);
  assert.equal(last.who, 'agent:claude');
  assert.equal(last.action, 'updated');
  assert.equal((await call('GET', 'me', asAgent('g'.repeat(43)))).json.email, 'agent:chatgpt');
});

test('an assistant key cannot send, sync, sign out or do anything else', async () => {
  const { call, mails } = setup({ env: AGENT_ENV });
  await call('GET', 'list', asAgent());
  for (const [method, action, body] of [['POST', 'send', { id: ADA, ...MESSAGE }], ['POST', 'send', { test: true, ...MESSAGE }], ['POST', 'sync', {}], ['POST', 'logout', {}], ['POST', 'request', { email: 'support@nogoon.io' }], ['GET', 'nope']]) {
    const res = await call(method, action, { ...asAgent(), body });
    assert.equal(res.status, 403, `${method} ${action}`);
    assert.equal(res.json.error, 'agent_scope');
  }
  assert.equal(mails.length, 0);
});

test('a wrong, weak, missing or browser-borne key is refused', async () => {
  const { call } = setup({ env: AGENT_ENV });
  assert.equal((await call('GET', 'list', asAgent('z'.repeat(43)))).status, 401);
  assert.equal((await call('GET', 'list', asAgent('short'))).status, 401);       // listed, but too short to count
  assert.equal((await call('GET', 'list', { headers: { authorization: 'Basic abc' } })).status, 401);
  // From a page: a POST carries Origin, and a signed-in browser a cookie.
  assert.equal((await call('POST', 'update', { headers: { authorization: `Bearer ${KEY}` }, body: { id: ADA, status: 'support' } })).status, 403);
  assert.equal((await call('GET', 'list', asAgent(KEY, { cookie: `${COOKIE}=${'B'.repeat(43)}` }))).status, 403);
  // The custom header is still required on a write.
  assert.equal((await call('POST', 'update', { ...asAgent(KEY, { 'x-nogoon-crm': null }), body: { id: ADA, status: 'support' } })).status, 403);

  const off = setup();
  assert.equal((await off.call('GET', 'list', asAgent())).status, 401);
});

test('guessing keys is cut off, and a valid key still works for its owner', async () => {
  const { call } = setup({ env: AGENT_ENV });
  for (let i = 0; i < 10; i++) assert.equal((await call('GET', 'list', asAgent('z'.repeat(43)))).status, 401);
  assert.equal((await call('GET', 'list', asAgent('z'.repeat(43)))).status, 429);
  assert.equal((await call('GET', 'list', asAgent(KEY))).status, 429);            // same address, still locked
  assert.equal((await call('GET', 'list', { ...asAgent(KEY), ip: '198.51.100.9' })).status, 200);
});

test('the page script does not hide a browser object it relies on', () => {
  // A helper once named `history` broke sign-in: history.replaceState was gone.
  const js = page('n').split('<script nonce="n">')[1].split('</script>')[0];
  for (const name of ['history', 'location', 'document', 'navigator', 'fetch', 'alert', 'URLSearchParams']) {
    assert.ok(!new RegExp(`\\b(function|const|let|var|class)\\s+${name}\\b`).test(js), `the page script redefines ${name}`);
  }
});
