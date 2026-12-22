import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { FREE_KEY } from '../lib/free.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const { rewrites, redirects } = JSON.parse(read('vercel.json'));
const markdown = readdirSync('public/method').filter(name => name.endsWith('.md'));
const guides = ['method', ...markdown.map(name => 'method/' + name.slice(0, -3))];

test('The guide and its chapters are linked in text, HTML and the sitemap', () => {
  const index = read('public/llms.txt');
  const complete = read('public/llms-full.txt');
  const sitemap = read('public/sitemap.xml');
  assert.ok(guides.length >= 9);
  for (const slug of [...guides, 'session', 'free']) {
    const url = 'https://nogoon.io/' + slug;
    const html = read('public/' + slug + '.html');
    assert.ok(html.includes('rel="canonical" href="' + url + '"'), slug);
    assert.ok(sitemap.includes('<loc>' + url + '</loc>'), slug);
    assert.ok(rewrites.some(r => r.source === '/' + slug && r.destination === '/' + slug + '.html'), slug);
    assert.match(html, /<script src="\/ph\.js" defer><\/script>/);
    if (!guides.includes(slug)) continue;
    assert.ok(index.includes(url + '.md)'), slug);
    assert.ok(html.includes('type="text/markdown" href="' + url + '.md"'), slug);
    assert.ok(read('public/' + slug + '.md').includes(url), slug);
    assert.ok(complete.includes(url), slug);
  }
});

test('The only paid offer on public entry pages and in AI references is the founder call', () => {
  for (const page of ['index.html', 'pricing.html', 'session.html', 'method.md', 'llms.txt', 'llms-full.txt']) {
    const text = read('public/' + page);
    assert.match(text, /\$99\b/);
    assert.doesNotMatch(text, /\$9(?:\D|$)/);
    assert.match(text, /free/i);
    assert.match(text, /\/session\b/);
  }
  assert.ok(read('public/free.html').includes(FREE_KEY));
  for (const source of ['/checkout', '/checkout.html']) {
    assert.ok(redirects.some(r => r.source === source && r.destination === '/free'));
  }
});
