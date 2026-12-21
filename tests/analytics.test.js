import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { webcrypto } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';

const root = new URL('../public/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const inline = (html, needle) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(m => m[1]).find(src => src.includes(needle));
const measurement = 'G-0TPCRYPNQT';

// Run shipped JS with deterministic, offline sinks. Nothing here contacts
// Google, PostHog, Stripe, the download server, or support.
function browser(path, state = null) {
  const events = [], mirrored = [], observers = [], listeners = {};
  const elements = new Map(), storage = new Map();
  const element = () => ({
    dataset: {}, style: {}, classList: { add() {} }, addEventListener() {},
    getBoundingClientRect: () => ({ top: 0, height: 1000 }),
    querySelector: () => element()
  });
  const doc = {
    hidden: false, documentElement: { scrollHeight: 2400 },
    getElementById: element, querySelectorAll: () => [],
    querySelector: selector => elements.get(selector) || null,
    addEventListener(name, fn) { (listeners[name] ||= []).push(fn); },
    removeEventListener() {}
  };
  const ctx = createContext({
    URL, URLSearchParams, TextEncoder, crypto: webcrypto, document: doc,
    location: new URL(path, 'https://nogoon.io'), scrollY: 0, innerHeight: 800,
    history: { state, replaceState(data, _, url) {
      this.state = data;
      if (url) ctx.location = new URL(url, ctx.location);
    } },
    performance: { now: () => 0 },
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    sessionStorage: { getItem: () => null, setItem() {} },
    posthog: { __SV: 1, init() {}, capture: (name, data) => mirrored.push({ name, data }) },
    gtag: (type, name, data) => { if (type === 'event') events.push({ name, data }); },
    IntersectionObserver: class {
      constructor(fn) { this.notify = fn; observers.push(this); }
      observe() {}
      unobserve() {}
    },
    addEventListener: doc.addEventListener, removeEventListener() {},
    setTimeout() {}, clearTimeout() {}, requestAnimationFrame: fn => fn(),
    matchMedia: () => ({ matches: true, addEventListener() {} })
  });
  ctx.window = ctx;
  const run = script => runInContext(script, ctx);
  const fire = (name, event) => (listeners[name] || []).forEach(fn => fn(event));
  function start() {
    run(read('ph.js'));
    run(read('journey.js'));
    fire('DOMContentLoaded');
  }
  return { ctx, elements, element, doc, events, mirrored, start, fire, run, observers };
}

test('every public page uses one loader, one GA4 configuration and one mirrored acquisition event', () => {
  for (const dir of ['', 'blog/']) {
    for (const name of readdirSync(new URL(dir, root)).filter(f => f.endsWith('.html'))) {
      const file = dir + name;
      const html = read(file);
      if (file === 'windows-stats.html') {
        assert.doesNotMatch(html, /googletagmanager|\/ph\.js|\/journey\.js/);
        continue;
      }
      assert.equal(html.match(/src="https:\/\/www\.googletagmanager\.com\/gtag\/js\?/g)?.length, 1, file);
      assert.equal(html.split("gtag('config', '" + measurement + "'").length, 2, file);
      if (['reply.html', 'success.html', 'blog/_template.html'].includes(file)) continue;
      const path = '/' + file.replace(/index\.html$/, '');
      const { run, events, mirrored, start } = browser(path + '?gclid=private');
      const product = html.match(/function track\(name, data\)[\s\S]*?document\.addEventListener\('DOMContentLoaded', \(\) => track\('product_view'\).*?;/);
      if (product) run(product[0]);
      start();
      for (const stream of [events, mirrored]) {
        assert.equal(stream.filter(e => e.name === 'site_entry').length, 1, file);
        assert.equal(stream.filter(e => ['page_view', '$pageview', 'purchase'].includes(e.name)).length, 0, file);
        if (dir && name !== 'index.html') assert.equal(stream.filter(e => e.name === 'article_view').length, 1, file);
        if (html.includes("track('product_view')")) assert.equal(stream.filter(e => e.name === 'product_view').length, 1, file);
        for (const { data } of stream) {
          assert.equal(data.entry_channel, 'google_ads', file);
          assert.equal(data.content_path, data.entry_path, file);
          assert.ok(data.page_group, file);
        }
        assert.doesNotMatch(JSON.stringify(stream), /private/, file);
      }
    }
  }
});

test('CTA impressions require half visibility and fire once per position on both platforms', () => {
  for (const win of [true, false]) {
    const { elements, doc, observers, start, events, mirrored } = browser('/porn-blocker');
    const link = { pathname: win ? '/api/windows' : '/app.dmg',
      getAttribute: () => "track('download_click',{location:'hero'})" };
    elements.set('a.download-btn', link);
    doc.querySelectorAll = selector => selector.includes('download_click') ? [link] : [];
    start();
    const show = ratio => observers.forEach(o => o.notify([{ target: link, isIntersecting: true, intersectionRatio: ratio }]));
    show(0.2);
    assert.ok(!events.some(e => e.name === 'download_cta_view'));
    show(0.5); show(1);
    for (const stream of [events, mirrored]) {
      const views = stream.filter(e => e.name === 'download_cta_view');
      assert.equal(views.length, 1);
      assert.equal(views[0].data.cta_position, 'hero');
      assert.equal(views[0].data.download_platform, win ? 'windows' : 'mac');
      assert.ok(!stream.some(e => e.name === 'download_click'));
    }
  }
});

test('article engagement needs both visible time and depth, and a CTA click has a single owner', () => {
  const { ctx, doc, elements, element, run, start, fire, events, mirrored } = browser('/blog/how-to-quit?utm_medium=email');
  for (const key of ['.topic', '.contents', '.mobile-trial', '.prose']) elements.set(key, element());
  let time = 0, wake, top = 1200;
  ctx.performance.now = () => time;
  ctx.setTimeout = fn => { wake = fn; };
  elements.get('.prose').getBoundingClientRect = () => ({ top, height: 1500 });
  run(read('blog/_template.html').match(/function track\(name, data\)[\s\S]*?\n    \}/)[0]);
  run(read('blog/blog.js'));
  start();
  time = 20000; doc.hidden = true; fire('visibilitychange');
  time = 60000; doc.hidden = false; fire('visibilitychange');
  assert.ok(!events.some(e => e.name === 'article_engaged'));
  top = -500; fire('scroll');
  assert.ok(!events.some(e => e.name === 'article_engaged'));
  time += 10000; wake(); fire('scroll');
  const link = { hostname: 'nogoon.io', protocol: 'https:', pathname: '/', closest: () => null,
    matches: s => ['a[href]', '.mobile-trial'].includes(s) || s.includes('a.cta-btn') };
  fire('click', { target: { closest: () => link } });
  for (const stream of [events, mirrored]) {
    assert.equal(stream.filter(e => e.name === 'article_engaged').length, 1);
    const clicks = stream.filter(e => ['click_blog_cta', 'nav_click'].includes(e.name));
    assert.equal(clicks.length, 1);
    assert.equal(clicks[0].data.cta_position, 'mobile');
    assert.equal(clicks[0].data.article_topic, 'quitting');
  }
});

test('private URL parameters are removed before tags execute, including on reload', () => {
  for (const [file, args, key] of [
    ['success.html', '?session_id=private&source=app', 'sessionId'],
    ['reply.html', '?c=room&s=private', 'secret'],
    ['checkout.html', '#private', 'order']
  ]) {
    const html = read(file);
    const init = inline(html, 'history.replaceState');
    assert.ok(html.indexOf(init) < html.indexOf('googletagmanager.com'), file);
    const { ctx, run } = browser('/' + file + args);
    run(init);
    assert.equal(ctx.location.search + ctx.location.hash, '');
    assert.equal(ctx.history.state[key], 'private');
    run(init);
    assert.equal(ctx.history.state[key], 'private');
    assert.ok(html.includes('ph-no-capture'));
  }
});

test('a checkout refresh keeps its handoff and does not start a second ecommerce checkout', async () => {
  let state = { order: 'private', fromApp: true };
  for (const first of [true, false]) {
    const { ctx, elements, element, events, mirrored, start, run } = browser('/checkout', state);
    for (const id of ['#form button', '#form', '#recover', '#price', '#total', '#status', '.summary']) elements.set(id, element());
    const widget = { on() {}, once(name, fn) { if (name === 'ready') fn(); }, mount() {} };
    const session = { currency: 'usd', total: { total: { amount: '$9.00' } } };
    ctx.fetch = async () => ({ ok: true, json: () => ({ clientSecret: 'private' }) });
    ctx.Stripe = () => ({ initCheckoutElementsSdk: () => ({
      loadActions: async () => ({ type: 'success', actions: { getSession: () => session } }),
      on() {}, createExpressCheckoutElement: () => widget,
      createContactDetailsElement: () => widget, createPaymentElement: () => widget
    }) });
    ctx.track = (name, data) => ctx.ngWebEvent(name, data);
    start();
    run(read('checkout.js'));
    await setImmediate();
    state = ctx.history.state;
    assert.equal(state.order, 'private');
    for (const stream of [events, mirrored]) {
      assert.equal(stream.filter(e => e.name === 'begin_checkout').length, Number(first));
      assert.ok(stream.some(e => e.name === 'checkout_ready'));
      assert.ok(stream.every(e => e.data.page_group === 'checkout' && e.data.checkout_origin === 'app'));
      assert.doesNotMatch(JSON.stringify(stream), /private|purchase|checkout_started/);
    }
  }
});

test('only verified, live receipts report a GA4 purchase, deduplicated and never mirrored by the client', async () => {
  const report = inline(read('success.html'), 'reportPurchaseOnce');
  for (const [sid, paid, live, count] of [
    ['cs_test_private', true, true, 0], ['cs_live_private', false, true, 0],
    ['cs_live_private', true, false, 0], ['cs_live_private', true, true, 1]
  ]) {
    const { ctx, events, mirrored, run } = browser('/success', { sessionId: sid });
    let digest;
    ctx.crypto = { subtle: { digest: (...args) => (digest = webcrypto.subtle.digest(...args)) } };
    ctx.fetch = async () => ({ ok: true, json: () => ({ paid, livemode: live, amount: 875, currency: 'eur' }) });
    run(read('ph.js'));
    for (let i = 0; i < 2; i++) {
      run(report);
      await setImmediate();
      await digest;
      await setImmediate();
    }
    assert.equal(mirrored.length, 0);
    assert.equal(events.length, count);
    if (count) {
      assert.equal(events[0].name, 'purchase');
      assert.equal(events[0].data.value, 8.75);
      assert.equal(events[0].data.currency, 'EUR');
      assert.equal(events[0].data.send_to, measurement);
      assert.match(events[0].data.transaction_id, /^[0-9a-f]{64}$/);
      assert.doesNotMatch(JSON.stringify(events), /private/);
    }
  }
});

test('license display and copy keep working on reload without forwarding private content', async () => {
  const receipt = read('success.html');
  const setup = inline(receipt, 'history.replaceState');
  const delivery = inline(receipt, 'function copyLicenseKey');
  const init = browser('/success?source=app&session_id=cs_live_private');
  init.run(setup);
  for (const page of [init, browser('/success', init.ctx.history.state)]) {
    const { ctx, doc, element, run, events, mirrored } = page;
    const nodes = new Map();
    doc.getElementById = id => {
      if (!nodes.has(id)) nodes.set(id, element());
      return nodes.get(id);
    };
    let copied;
    ctx.navigator = { userAgent: 'Mac', clipboard: { writeText: async value => { copied = value; } } };
    ctx.fetch = async url => {
      assert.equal(url, '/api/get-license?session=cs_live_private');
      return { ok: true, json: () => ({ key: 'secret-license' }) };
    };
    run(read('ph.js'));
    run(delivery);
    await setImmediate();
    run('copyLicenseKey()');
    await setImmediate();
    assert.equal(copied, 'secret-license');
    for (const stream of [events, mirrored]) {
      assert.deepEqual(stream.map(e => e.data.action), ['shown', 'copied']);
      assert.doesNotMatch(JSON.stringify(stream), /private|secret-license/);
    }
  }
});
