import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import comparison from '../funnels/pages-list.mjs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const page = read('public/best-porn-blocker.html');
const url = 'https://nogoon.io/best-porn-blocker';
const schemas = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map(match => JSON.parse(match[1]));

test('comparison keeps the home navigation, directory and working page anchors', () => {
  const home = read('public/index.html');
  for (const marker of [/<nav class="footer-dir"[\s\S]*?<\/nav>/, /<details class="platform">[\s\S]*?<\/details>/]) {
    assert.ok(home.match(marker));
    assert.equal(page.match(marker)?.[0], home.match(marker)[0]);
  }
  assert.ok(page.includes(read('funnels/compare.css').trimEnd()));
  assert.ok(page.includes(`<link rel="canonical" href="${url}">`));
  assert.ok(read('public/sitemap.xml').includes(`<loc>${url}</loc>`));
  assert.ok(page.includes('<script src="/windows-download.js"></script>'));
  for (const [, id] of page.matchAll(/href="#([^"]+)"/g)) {
    assert.equal(page.split(`id="${id}"`).length, 2, id);
  }
});

test('ranking, countdown and schema describe the same six products and questions', () => {
  const ids = ['nogoon', 'cold-turkey', 'canopy', 'covenant-eyes', 'cleanbrowsing', 'blocksite'];
  const summary = [...page.matchAll(/href="#([^"]+)" class="cmp-row"/g)].map(m => m[1]);
  const countdown = [...page.matchAll(/<article class="cmp-entry" id="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(summary, ids);
  assert.deepEqual(countdown, [...ids].reverse());
  const list = schemas.find(s => s['@type'] === 'ItemList');
  assert.deepEqual(list.itemListElement.map(i => [i.position, i.name, i.url]),
    ids.map((id, i) => [i + 1, comparison.ranking[i].name, url + '#' + id]));
  const faq = schemas.find(s => s['@type'] === 'FAQPage');
  assert.deepEqual(faq.mainEntity.map(q => q.name),
    [...page.matchAll(/class="faq-q" aria-expanded="false">([^<]+)<\/button>/g)].map(m => m[1]));
  assert.match(page, /We make nogoon/);
  assert.equal(page.match(/<strong>Best for<\/strong>/g).length, 6);
  assert.deepEqual([...page.matchAll(/class="cmp-source" href="(https:[^"]+)"/g)].map(m => new URL(m[1]).hostname),
    ['blocksite.co', 'cleanbrowsing.org', 'support.covenanteyes.com', 'support.canopy.us', 'getcoldturkey.com']);
});

test('both trial buttons report distinct locations through the home tracking helper', () => {
  assert.match(page, /gtag\('config', '[^']+'\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/);
  const hits = [];
  let onReady;
  const ctx = {
    window: {}, gtag: (type, name, data) => hits.push([type, name, data.product, data.location]),
    document: { addEventListener(name, callback, options) {
      assert.equal(name, 'DOMContentLoaded');
      assert.equal(options.once, true);
      onReady = callback;
    } }
  };
  runInNewContext(page.match(/function track\(name, data\)[\s\S]*?track\('product_view'\).*?;/)[0], ctx);
  assert.equal(hits.length, 0);
  onReady();
  const downloads = [...page.matchAll(/<a class="cta download-btn"[^>]+onclick="([^"]+)"/g)];
  for (const [, onclick] of downloads) runInNewContext(onclick, ctx);
  assert.deepEqual(hits, [
    ['event', 'product_view', 'app', undefined],
    ['event', 'download_click', 'app', 'compare_hero'],
    ['event', 'download_click', 'app', 'compare_install'],
  ]);
  assert.equal(page.match(/Download for Mac Free/g).length, 2);
  assert.deepEqual([...page.matchAll(/track\('click_ask_gpt',\{location:'([^']+)'/g)].map(m => m[1]),
    ['compare_hero', 'compare_install']);
});

test('comparison captures campaign-only and Google click URLs without sending a real visit', () => {
  const capture = page.match(/\(function captureAttribution\(\)[\s\S]*?\n    \}\)\(\);/)[0];
  for (const search of ['?utm_campaign=porn-blocker', '?utm_campaign=porn-blocker&platform=windows&gclid=test']) {
    const requests = [];
    runInNewContext(capture, {
      URLSearchParams, window: { location: new URL(url + search) }, document: { referrer: '' },
      sessionStorage: { getItem() {}, setItem() {} },
      fetch: async (target, options) => { requests.push([target, JSON.parse(options.body)]); },
    });
    assert.equal(requests.length, 1);
    const [[target, data]] = requests;
    assert.equal(target, '/api/attr');
    assert.equal(data.utm_campaign, 'porn-blocker');
    assert.equal(data.landing_path, '/best-porn-blocker');
    assert.equal(data.gclid, new URLSearchParams(search).get('gclid') || '');
  }
});
