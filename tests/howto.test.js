import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderHowto, SLUG } from '../funnels/howto.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const page = read(`public/${SLUG}.html`);

test('the how-to page is the one the generator makes from the current home page', () => {
  const fresh = renderHowto({ home: read('public/index.html'), css: read('funnels/howto.css').trimEnd() });
  assert.equal(page, fresh, 'run: node funnels/links.mjs');
});

test('the how-to page keeps the tracking of the home page', () => {
  const config = page.indexOf("gtag('config'");
  const ph = page.indexOf('<script src="/ph.js" defer></script>');
  assert.ok(config > 0 && ph > config, 'ph.js right after the gtag config');
  assert.ok(page.includes('function track(name, data)'));
  assert.ok(page.includes("track('product_view')"));
  assert.ok(page.includes("fetch('/api/attr'"), 'ad click capture');
  const locations = [...page.matchAll(/track\('download_click',\{location:'([^']+)'\}\)/g)].map((m) => m[1]);
  assert.deepEqual(locations, ['howto_hero', 'howto_step1', 'howto_install']);
});

test('the how-to page has its own address, title and structured data', () => {
  assert.ok(page.includes(`<link rel="canonical" href="https://nogoon.io/${SLUG}">`));
  assert.equal((page.match(/<title>/g) || []).length, 1);
  const data = JSON.parse(page.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const byType = Object.fromEntries(data['@graph'].map((g) => [g['@type'], g]));
  assert.equal(byType.HowTo.step.length, 5);
  assert.ok(byType.FAQPage.mainEntity.length >= 6);
  for (let i = 1; i <= 5; i++) assert.ok(page.includes(`id="step-${i}"`), `step ${i}`);
  const vercel = JSON.parse(read('vercel.json'));
  assert.ok(vercel.rewrites.some((r) => r.source === `/${SLUG}` && r.destination === `/${SLUG}.html`));
  assert.ok(read('public/sitemap.xml').includes(`<loc>https://nogoon.io/${SLUG}</loc>`));
});

test('the hero keeps its "Ask ChatGPT if it\'s safe" link, on the home and on the how-to page', () => {
  for (const [html, location] of [[read('public/index.html'), 'hero'], [page, 'howto_hero']]) {
    const link = html.match(/<p class="ask-ai"><a href="(https:\/\/chatgpt\.com\/\?q=[^"]+)"[^>]*>Ask ChatGPT/);
    assert.ok(link, 'link under the hero button');
    assert.match(decodeURIComponent(link[1]), /Nogoon \(nogoon\.io\), a porn blocker app for Mac/);
    assert.ok(html.includes(`track('click_ask_gpt',{location:'${location}'})`));
    assert.ok(html.indexOf('class="ask-ai"') < html.indexOf('class="assurances"'));
  }
  // Windows visitors get their own question, set by the Windows script.
  assert.match(decodeURIComponent(read('public/windows-download.js')), /a porn blocker app for Windows/);
});

test('every download button has the "Ask ChatGPT" link under it, with its own name', () => {
  const names = (html, event) => [...html.matchAll(new RegExp(`track\\('${event}',\\{location:'([a-z_0-9]+)'\\}\\)`, 'g'))].map((m) => m[1]);
  for (const html of [read('public/index.html'), page]) {
    assert.deepEqual(names(html, 'click_ask_gpt'), names(html, 'download_click'));
    const questions = new Set([...html.matchAll(/<p class="ask-ai"><a href="([^"]+)"/g)].map((m) => m[1]));
    assert.equal(questions.size, 1, 'one question for all the links');
  }
  assert.equal(names(read('public/index.html'), 'click_ask_gpt').length, 5);
});
