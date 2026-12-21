import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import core from '../funnels/pages-core.mjs';
import brands from '../funnels/pages-brands.mjs';
import permanent from '../funnels/permanent.mjs';

// The ranking and long-form how-to use their own home-based layouts.
const pages = [...core, ...brands, permanent].filter(page => !page.ranking).map(page => ({
  page, html: readFileSync(new URL('../public/' + page.slug + '.html', import.meta.url), 'utf8'),
}));

test('search landings share the hero, keep article sections and have working jump links', () => {
  for (const { page, html } of pages) {
    const { slug } = page;
    assert.equal(html.match(/<h1\b/g)?.length, 1, slug);
    assert.ok(html.includes('href="/funnels.css"'), slug);
    assert.ok(html.includes('class="hero-product"'), slug);
    assert.ok(html.includes('aria-label="Main navigation"'), slug);
    if (page.guide) assert.ok(html.includes('class="guide"'), slug);
    else assert.equal(html.match(/class="demo-toggle"/g)?.length, 3, slug);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(new Set(ids).size, ids.length, slug + ' duplicate ID');
    for (const [, target] of html.matchAll(/href="#([^"]+)"/g)) {
      assert.ok(ids.includes(target), slug + ' missing #' + target);
    }
  }
});

test('each search landing keeps its download tracking and free trial labels', () => {
  for (const { page, html } of pages) {
    const buttons = [...html.matchAll(/<a [^>]*class="cta download-btn"[^>]*>[\s\S]*?<\/a>/g)];
    const locations = buttons.map(([button]) => {
      assert.match(button, /Download for (Mac|Windows) Free/, page.slug);
      return button.match(/track\('download_click',\s*\{location:'([^']+)'/)?.[1];
    });
    assert.deepEqual(locations, page === permanent
      ? ['hero', 'section_resisting', 'section_apps', 'section_blocking', 'section_install']
      : ['hero', 'mid', 'footer'], page.slug);
  }
});

test('visible search FAQs match their structured data', () => {
  const decode = s => s.replaceAll('&quot;', '"').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
  for (const { page, html } of pages) {
    const faq = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1])).find(s => s['@type'] === 'FAQPage');
    const entries = [...html.matchAll(/class="faq-q"[^>]*>([^<]+)<\/button>\s*<div class="faq-a">\s*<p>([^<]+)<\/p>/g)];
    assert.ok(entries.length > 0, page.slug);
    assert.deepEqual(entries.map(([, q, a]) => [decode(q), decode(a)]),
      faq.mainEntity.map(q => [q.name, q.acceptedAnswer.text]), page.slug);
  }
});
