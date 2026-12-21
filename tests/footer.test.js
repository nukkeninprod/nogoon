import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import core from '../funnels/pages-core.mjs';
import brands from '../funnels/pages-brands.mjs';

const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const footer = html => html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];

test('the three directories expose all the tracked links even without JavaScript', () => {
  const pages = [...core, ...brands].map(p => p.slug);
  const expected = [...pages, 'block-porn-permanently', 'how-to-stop-gooning'].sort();
  for (const slug of ['index', 'best-porn-blocker', 'how-to-stop-gooning']) {
    const html = read(slug + '.html');
    const dir = footer(html).match(/<nav class="footer-dir"[\s\S]*?<\/nav>/)[0];
    const groups = [...dir.matchAll(/<details open>\s*<summary>.+?<\/summary>([\s\S]*?)<\/details>/g)];
    assert.equal(groups.length, 5);
    const links = groups.flatMap(([, body]) => [...body.matchAll(/<a href="\/([^"]+)"[^>]*>/g)]);
    assert.deepEqual(links.map(([, dest]) => dest).sort(), expected, slug);
    for (const [link, dest] of links) {
      assert.ok(link.includes(`track('nav_click',{location:'footer',label:'${dest}'})`), link);
    }
  }
});

test('the compact and full footer keep their navigation and back-to-top target', () => {
  for (const slug of ['index', 'about', 'pricing', 'ios', 'block-porn-permanently', 'porn-blocker']) {
    const html = read(slug + '.html');
    assert.match(html, /href="\/footer.css"/);
    assert.equal(html.split('id="top"').length, 2, slug);
    const links = [...footer(html).matchAll(/<a [^>]*href="([^"]+)"/g)].map(m => m[1]);
    for (const dest of ['/', '/about', '/blog', '/privacy.html', '/terms.html', 'mailto:support@nogoon.io', '#top']) {
      assert.equal(links.filter(href => href === dest).length, 1, slug + ' ' + dest);
    }
  }
});
