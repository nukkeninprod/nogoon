import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';

const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const journey = read('journey.js');
const bridge = read('ph.js');

test('each public content page loads the bridge and journey exactly once, in order', () => {
  for (const dir of ['', 'blog/']) {
    for (const file of readdirSync(new URL('../public/' + dir, import.meta.url)).filter(f => f.endsWith('.html'))) {
      const html = read(dir + file);
      const head = html.split('</head>')[0];
      if (file !== 'windows-stats.html') {
        assert.match(head, /gtag\('config', 'G-0TPCRYPNQT'(?:, [^\n]+)?\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/, file);
        assert.equal(html.split('src="/ph.js"').length, 2, file);
      }
      const excluded = ['windows-stats.html', 'reply.html', 'success.html'].includes(file);
      assert.equal(html.split('src="/journey.js"').length, excluded ? 1 : 2, file);
      if (excluded) continue;
      assert.ok(head.indexOf('/journey.js') > head.indexOf('/ph.js'), file);
      if (html.includes("track('download_click'")) assert.ok(html.includes('window.ngWebContext'), file);
    }
  }
});

// Run the actual GA -> PostHog bridge and inline handlers against local sinks.
function visit(path, { referrer = '', storage = new Map(), win = false, reload = false } = {}) {
  const events = [], mirrored = [], listeners = {};
  const faq = { open: true, addEventListener(n, f) { this[n] = f; }, querySelector: () => ({ textContent: 'Question' }) };
  const page = {
    URL, URLSearchParams, location: new URL(path, 'https://nogoon.io'),
    performance: { getEntriesByType: () => [{ type: reload ? 'reload' : 'navigate' }] },
    sessionStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    document: {
      referrer, documentElement: { scrollHeight: 2000 },
      querySelector: selector => selector === 'a.download-btn' ? { pathname: win ? '/api/windows' : '/app.dmg' } : null,
      querySelectorAll: selector => selector === '#faq details' ? [faq] : [],
      addEventListener: (n, f) => { listeners[n] = f; }
    },
    posthog: { __SV: 1, init() {}, capture: (name, data) => mirrored.push({ name, data }) },
    gtag: (_, name, data) => events.push({ name, data }),
    addEventListener: (n, f) => { listeners[n] = f; }, removeEventListener() {},
    scrollY: 1100, innerHeight: 900
  };
  page.window = page;
  const ctx = createContext(page);
  runInContext(bridge, ctx);
  runInContext(journey, ctx);
  function click(selector, props = {}) {
    const target = { matches: s => s === selector, closest: () => null, ...props };
    listeners.click({ target: { closest: () => target } });
  }
  return { ctx, events, mirrored, click, listeners, faq };
}

test('paid and non-paid entries use bounded labels without copying query strings or identifiers', () => {
  for (const [url, referrer, expected] of [
    ['/?gclid=private', '', 'google_ads'], ['/?gbraid=private', '', 'google_ads'],
    ['/?wbraid=private', '', 'google_ads'], ['/?gad_source=1', '', 'google_ads'],
    ['/?utm_source=Google&utm_medium=CPC&utm_term=private', '', 'google_ads'],
    ['/', 'https://www.google.fr/search?q=private', 'organic_search'],
    ['/', 'https://example.net/private', 'referral'], ['/', '', 'direct'],
    ['/?utm_source=news&utm_medium=email', '', 'email'], ['/?utm_medium=cpc', '', 'other_paid']
  ]) {
    const storage = new Map();
    const { events, mirrored } = visit(url, { referrer, storage });
    assert.equal(events.length, 1);
    assert.equal(mirrored.length, 1);
    assert.equal(events[0].name, 'site_entry');
    assert.equal(events[0].data.entry_channel, expected);
    assert.equal(mirrored[0].data.entry_channel, expected);
    assert.equal(events[0].data.send_to, 'G-0TPCRYPNQT');
    assert.ok(!('send_to' in mirrored[0].data));
    assert.doesNotMatch(JSON.stringify([events, mirrored, ...storage.values()]), /private|"source":|"medium":/);
  }
});

test('one entry across the blog, home and Pricing, one tracked download per click on either OS', () => {
  for (const win of [true, false]) {
    const storage = new Map();
    visit('/blog/example?gclid=private', { storage });
    assert.equal(visit('/', { storage, referrer: 'https://nogoon.io/blog/example' }).events.length, 0);
    const { ctx, events, mirrored, click } = visit('/pricing', { storage, referrer: 'https://nogoon.io/', win });
    runInContext(journey, ctx);
    const html = read('pricing.html');
    runInContext(html.match(/function track\(name, data\)[\s\S]*?\n    \}/)[0], ctx);
    const ctas = [...html.matchAll(/class="cta download-btn download"[^>]+onclick="([^"]+)"/g)];
    for (const [, handler] of ctas) {
      click('[onclick*="track("], .download-btn');
      runInContext(handler, ctx);
    }
    for (const stream of [events, mirrored]) {
      assert.deepEqual(stream.map(e => e.name), ['pricing_view', 'download_click', 'download_click']);
      assert.deepEqual(stream.slice(1).map(e => e.data.cta_position), ['pricing_hero', 'pricing_bottom']);
      for (const { data } of stream) {
        assert.equal(data.entry_channel, 'google_ads');
        assert.equal(data.entry_path, '/blog/example');
        assert.equal(data.page_group, 'pricing');
      }
      assert.equal(stream[1].data.download_platform, win ? 'windows' : 'mac');
    }
  }
});

test('Pricing ignores the default FAQ state, repeated comparison choices and repeat scrolling', () => {
  const { click, faq, events, mirrored, listeners } = visit('/pricing');
  faq.toggle();
  faq.open = false; faq.toggle();
  faq.open = true; faq.toggle();
  for (const pressed of ['false', 'true']) {
    click('button[data-years]', { getAttribute: () => pressed, dataset: { years: '5' } });
  }
  listeners.scroll(); listeners.scroll();
  for (const stream of [events, mirrored]) {
    assert.equal(stream.filter(e => e.name === 'faq_open').length, 1);
    assert.deepEqual(stream.filter(e => e.name === 'pricing_compare').map(e => e.data.comparison_years), [5]);
    assert.deepEqual(stream.filter(e => e.name === 'scroll_depth').map(e => e.data.percent), [25, 50, 75, 100]);
  }
});

test('reloads, disabled storage, expired sessions and preview hosts are handled safely', () => {
  const storage = new Map();
  visit('/?gclid=private', { storage });
  assert.equal(visit('/?gclid=private', { storage, reload: true }).events.length, 0);
  storage.set('ng_web_entry_v1', JSON.stringify({ page: '/', channel: 'google_ads', time: Date.now() - 1800001 }));
  assert.equal(visit('/pricing', { storage }).events[0].data.entry_channel, 'direct');
  const denied = { get() { throw Error('private'); }, set() { throw Error('private'); } };
  assert.deepEqual(visit('/pricing', { storage: denied }).events.map(e => e.name), ['site_entry', 'pricing_view']);
  assert.equal(visit('https://preview.vercel.app/pricing').events.length, 0);
});

test('an OS switch and Stripe return retain the original article and paid channel', () => {
  const storage = new Map();
  const article = '/blog/how-to-block?gclid=private';
  visit(article, { storage });
  const switchOS = visit(article + '&platform=windows', { storage, referrer: 'https://nogoon.io' + article });
  assert.deepEqual(switchOS.events.map(e => e.name), ['article_view']);
  const checkout = visit('/checkout', { storage, referrer: 'https://checkout.stripe.com/' });
  for (const stream of [checkout.events, checkout.mirrored]) {
    assert.deepEqual(stream.map(e => e.name), ['checkout_view']);
    assert.equal(stream[0].data.entry_channel, 'google_ads');
    assert.equal(stream[0].data.entry_path, '/blog/how-to-block');
    assert.doesNotMatch(JSON.stringify(stream), /private|stripe\.com/);
  }
});

test('article navigation distinguishes related posts, removes queries and never labels private destinations', () => {
  const { click, events, mirrored } = visit('/blog/first.html', { referrer: 'https://nogoon.io/blog/?q=private' });
  const link = { hostname: 'nogoon.io', closest: s => s.includes('.related') ? {} : null, protocol: 'https:' };
  click('a[href]', { ...link, pathname: '/blog/next.html', search: '?email=private' });
  click('a[href]', { ...link, pathname: '/reply', search: '?s=private' });
  for (const stream of [events, mirrored]) {
    assert.deepEqual(stream.map(e => e.name), ['article_view', 'article_select']);
    assert.equal(stream[1].data.target_path, '/blog/next');
    assert.equal(stream[1].data.previous_path, '/blog');
    assert.equal(stream[1].data.placement, 'related');
    assert.doesNotMatch(JSON.stringify(stream), /private|email|reply/);
  }
});
