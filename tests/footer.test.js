import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import core from '../funnels/pages-core.mjs';
import brands from '../funnels/pages-brands.mjs';

const root = new URL('../public/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const footer = html => html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
const privateScreens = new Set(['reply.html', 'success.html', 'windows-stats.html']);
const files = ['', 'blog/'].flatMap(dir => readdirSync(new URL(dir, root))
  .filter(name => name.endsWith('.html')).map(name => dir + name))
  .filter(file => !privateScreens.has(file));

test('every public page and the article template expose the same tracked directory without JavaScript', () => {
  const pages = [...core, ...brands].map(p => p.slug);
  const expected = [...pages, 'block-porn-permanently', 'how-to-stop-gooning'].sort();
  const directory = html => footer(html)?.match(/<nav class="footer-dir"[\s\S]*?<\/nav>/)?.[0];
  const home = directory(read('index.html'));
  const groups = [...home.matchAll(/<details open>\s*<summary>.+?<\/summary>([\s\S]*?)<\/details>/g)];
  assert.equal(groups.length, 5);
  const links = groups.flatMap(([, body]) => [...body.matchAll(/<a href="\/([^"]+)"[^>]*>/g)]);
  assert.deepEqual(links.map(([, dest]) => dest).sort(), expected);
  for (const [link, dest] of links) {
    assert.ok(link.includes(`track('nav_click',{location:'footer',label:'${dest}'})`), link);
  }
  for (const file of files) {
    const html = read(file);
    assert.equal(html.match(/<footer\b/g)?.length, 1, file);
    assert.equal(html.match(/class="footer-dir"/g)?.length, 1, file);
    assert.equal(directory(html), home, file);
    assert.match(html, /function track\(name, data\)/, file);
    assert.equal(html.match(/src="\/footer\.js"/g)?.length, 1, file);
  }
});

test('each footer keeps its styling, secondary navigation and back-to-top target', () => {
  assert.match(read('blog/blog.css'), /@import url\("\/footer.css"\)/);
  for (const file of files) {
    const html = read(file);
    assert.ok(html.includes('href="/footer.css"') || html.includes('href="/blog/blog.css"'), file);
    assert.equal(html.split('id="top"').length, 2, file);
    const links = [...footer(html).matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
    for (const dest of ['/', '/about', '/blog', '/privacy.html', '/terms.html', 'mailto:support@nogoon.io', '#top']) {
      assert.equal(links.filter(href => href === dest).length, 1, file + ' ' + dest);
    }
  }
});

test('mobile folding keeps the focused group open when resizing from desktop', () => {
  const focus = {};
  const groups = [true, false].map(focused => ({ open: true, contains: el => focused && el === focus }));
  const document = { querySelectorAll: () => groups, activeElement: null };
  const mq = { matches: true, addEventListener(name, fn) { this[name] = fn; } };
  runInNewContext(read('footer.js'), { document, matchMedia: () => mq });
  assert.deepEqual(groups.map(g => g.open), [false, false]);
  mq.matches = false;
  mq.change();
  assert.deepEqual(groups.map(g => g.open), [true, true]);
  document.activeElement = focus;
  mq.matches = true;
  mq.change();
  assert.deepEqual(groups.map(g => g.open), [true, false]);
});
