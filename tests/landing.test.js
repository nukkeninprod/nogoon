import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const home = read('index.html');
const locations = ['hero', 'section_resisting', 'section_apps', 'section_blocking', 'section_install'];

test('home shows the permanent price and free trial before the download', () => {
  const product = home.indexOf('class="hero-product"');
  const price = home.indexOf('class="hero-price"');
  assert.ok(product > 0 && price > product);
  const download = home.indexOf('class="hero-download"');
  assert.ok(download > price);
  const offer = home.slice(price, download).replace(/<[^>]*>/g, ' ');
  assert.match(offer, /\$\s*9\s+One-time payment\s+Try it free for 72 hours/);
  const meta = home.indexOf('class="hero-download-meta"', download);
  const end = home.indexOf('class="arc-separator-container"', meta);
  assert.ok(meta > download && end > meta);
  const row = home.slice(meta, end);
  assert.match(row, /Ask ChatGPT/);
  assert.deepEqual([...row.matchAll(/<li>([^<]+)<\/li>/g)].map(m => m[1]), ['No account', 'No subscription']);
  assert.doesNotMatch(home, /\/preview\.(js|css)|Local preview/);
  assert.match(home, /gtag\('config', '[^']+'\);\s*<\/script>\s*<script src="\/ph.js" defer><\/script>/);
  assert.match(home, /function track\(name, data\)[\s\S]*?gtag\('event', name, payload\)[\s\S]*?track\('product_view'\)/);
  assert.deepEqual([...home.matchAll(/track\('download_click',\{location:'([^']+)'/g)].map(m => m[1]), locations);
});

test('reviews follow the home hero and stay out of generated pages', () => {
  assert.match(home, /<div class="page-content">\s*<div id="stories"/);
  assert.ok(home.indexOf('id="stories"') < home.indexOf('id="how-it-works"'));
  for (const slug of ['porn-blocker', 'best-porn-blocker', 'how-to-stop-gooning']) {
    assert.doesNotMatch(read(slug + '.html'), /id="stories"|class="story-row"/, slug);
  }
});

test('each home illustration has a pause control and its matching feature', () => {
  const sections = [...home.matchAll(/<section class="chapter">([\s\S]*?)<\/section>/g)];
  assert.equal(sections.length, 3);
  for (const [i, name] of ['resisting', 'apps', 'blocking'].entries()) {
    const section = sections[i][1];
    assert.ok(section.includes('data-section="' + name + '"'));
    assert.ok(section.includes("location:'section_" + name + "'"));
    assert.match(section, /class="stage" aria-hidden="true"/);
    assert.match(section, /class="demo-toggle" aria-label="Pause animation"/);
  }
  for (const slug of ['best-porn-blocker', 'how-to-stop-gooning']) {
    assert.doesNotMatch(read(slug + '.html'), /hero-download-meta|hero-product|hero-license|\/landing\.(js|css)|demo-toggle/);
  }
});

test('Windows changes every download and prompt, omitting the help link only on the compact hero', () => {
  for (const compact of [true, false]) {
    const prompts = locations.map(() => ({}));
    let help;
    const hero = { querySelector: () => ({ append: (_, link) => { help = link.href; } }) };
    const buttons = locations.map(() => ({
      closest: selector => selector === '.hero' ? hero : selector === '.hero-download' && compact,
      querySelector: () => null,
      addEventListener() {},
    }));
    const document = {
      querySelector: () => null,
      querySelectorAll: selector => ({ 'a.download-btn': buttons, '.ask-ai a': prompts }[selector] || []),
      createElement: () => ({ style: {} }),
    };
    runInNewContext(read('windows-download.js'), { document, URLSearchParams, location: { search: '?platform=windows' } });
    assert.equal(help, compact ? undefined : '/windows-install.html');
    for (const button of buttons) {
      assert.equal(button.href, '/api/windows?action=download');
      assert.match(button.innerHTML, /Download for Windows Free/);
    }
    for (const prompt of prompts) assert.match(decodeURIComponent(prompt.href), /porn blocker app for Windows/);
  }
});
