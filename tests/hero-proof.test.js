import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import core from '../funnels/pages-core.mjs';
import brands from '../funnels/pages-brands.mjs';
import { SLUG as howto } from '../funnels/howto.mjs';

const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const pages = [
  'index', 'block-porn-permanently', 'ios', 'windows-install', howto,
  ...[...core, ...brands].map(page => page.slug),
];

test('every download landing has one shared badge immediately above its headline', () => {
  const badge = '<p class="hero-proof">Join 500+ people blocking porn</p>';
  assert.ok(read('hero-proof.css').includes('.hero-proof::before'));
  for (const slug of pages) {
    const html = read(slug + '.html');
    assert.equal(html.split(badge).length - 1, 1, slug);
    assert.ok(html.split(badge)[1].trimStart().startsWith('<h1>'), slug);
    assert.ok(html.split('</head>')[0].includes('href="/hero-proof.css"'), slug);
  }
});

test('the hero CTA on every landing still reports its download location', () => {
  for (const slug of pages) {
    const html = read(slug + '.html');
    const cta = html.match(/<a class="(?:cta download-btn|button)"[^>]*>|<a [^>]+class="download-btn"[^>]*>/)?.[0];
    assert.match(cta || '', /track\('download_click',\{location:'[^']+'/, slug);
    assert.match(html, /function track\(name, data\)[\s\S]*?gtag\('event', name,/, slug);
    assert.match(html, /gtag\('config', '[^']+'\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/, slug);
  }
});
