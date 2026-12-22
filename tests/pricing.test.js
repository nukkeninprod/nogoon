import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const pricing = read('public/pricing.html');

test('The home and guide headers link to Pricing in the shared navigation', () => {
  for (const page of ['index', 'best-porn-blocker', 'how-to-stop-gooning']) {
    const nav = read('public/' + page + '.html').match(/id="nav-links">([\s\S]*?)<\/div>/)?.[1];
    assert.equal(nav?.match(/href="\/pricing"/g)?.length, 1, page);
    assert.ok(nav.includes("track('nav_click',{location:'header',label:'pricing'})"), page);
  }
  const { rewrites } = JSON.parse(read('vercel.json'));
  assert.equal(rewrites.find(rule => rule.source === '/pricing')?.destination, '/pricing.html');
  assert.ok(pricing.includes('rel="canonical" href="https://nogoon.io/pricing"'));
  assert.ok(read('public/sitemap.xml').includes('<loc>https://nogoon.io/pricing</loc>'));
});

test('Pricing shows the free desktop offer and only paid service', () => {
  assert.ok(pricing.includes('data-once="0"'));
  assert.ok(pricing.includes('href="/session"'));
  assert.ok(pricing.includes('60-minute call with the founder for $99 USD'));
  assert.doesNotMatch(pricing, /\$9\b/);
  assert.doesNotMatch(pricing, /\$29\b|price-toggle/i);
});

test('the 30-day guarantee starts at purchase and gives a direct refund contact', () => {
  const terms = read('public/terms.html');
  assert.match(terms, /id="refunds"/);
  for (const file of ['public/session.html', 'public/pricing.html']) {
    assert.ok(read(file).includes('href="/terms.html#refunds"'));
  }
  assert.ok(read('public/success.html').includes('href="/terms.html#refunds"'));
  for (const html of [terms]) {
    const content = html.split('<footer')[0];
    assert.match(content, /30-day money-back guarantee/i);
    assert.match(content, /within 30 days of purchase/i);
    assert.match(content, /full refund/i);
    assert.ok(content.includes('mailto:support@nogoon.io?subject=Refund%20request'));
    assert.doesNotMatch(content, /all sales are final|refunds are not available/i);
  }
});

test('Pricing uses the home installer, platform selector and tracked downloads', () => {
  const installer = read('public/index.html').match(/class="cta download-btn"[^>]*href="([^"]+)"/)?.[1];
  assert.ok(installer);
  const links = pricing.match(/<a [^>]*\bdownload-btn\b[^>]*>/g);
  assert.equal(links?.length, 2);
  for (const [i, location] of ['pricing_hero', 'pricing_bottom'].entries()) {
    assert.ok(links[i].includes('href="' + installer + '"'));
    assert.ok(links[i].includes("track('download_click',{location:'" + location + "'})"));
  }
  assert.ok(pricing.includes('src="/windows-download.js"'));
  assert.ok(pricing.includes('src="/home.js"'));
  assert.match(pricing, /function track\(name, data\)[\s\S]*?gtag\('event', name, payload\)/);
  assert.match(pricing, /gtag\('config', '[^']+'\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/);
});
