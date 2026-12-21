import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const about = read('public/about.html');
const home = read('public/index.html');

test('About is linked in the home footer and served at its canonical URL', () => {
  const { rewrites } = JSON.parse(read('vercel.json'));
  assert.equal(rewrites.find(rule => rule.source === '/about')?.destination, '/about.html');
  assert.match(about, /rel="canonical" href="https:\/\/nogoon\.io\/about"/);
  assert.ok(read('public/sitemap.xml').includes('<loc>https://nogoon.io/about</loc>'));
  const footer = home.match(/<nav class="footer-links"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(footer?.includes('href="/about"'));
});

test('the home and generated guide menus include one tracked About us link', () => {
  for (const slug of ['index', 'best-porn-blocker', 'how-to-stop-gooning']) {
    const html = read('public/' + slug + '.html');
    const nav = html.match(/id="nav-links">([\s\S]*?)<\/div>/)?.[1];
    const links = nav?.match(/<a href="\/about"[^>]*>About us<\/a>/g);
    assert.equal(links?.length, 1, slug);
    assert.ok(links[0].includes("track('nav_click',{location:'header',label:'about'})"), slug);
  }
});

test('About uses the home installer, Windows switch and download tracking', () => {
  const installer = page => page.match(/class="cta download-btn"[^>]*href="([^"]+)"/)?.[1];
  assert.ok(installer(about));
  assert.equal(installer(about), installer(home));
  assert.ok(about.includes('src="/windows-download.js"'));
  assert.match(about, /class="cta download-btn"[^>]+track\('download_click',\{location:'about_trial'\}\)/);
  assert.match(about, /function track\(name, data\)[\s\S]*?gtag\('event', name, payload\)/);
  assert.match(about, /gtag\('config', '[^']+'\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/);
});
