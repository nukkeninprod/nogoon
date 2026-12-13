import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderSource, SOURCES } from '../funnels/source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

for (const page of SOURCES) {
  test(`/${page.slug} shows the current ${page.file}, whole`, () => {
    const html = read(`public/${page.slug}.html`);
    const script = read(page.file);
    assert.equal(html, renderSource(page, script), 'run: node funnels/links.mjs');
    const shown = unescape(html.match(/<pre><code>([\s\S]*)<\/code><\/pre>/)[1]);
    assert.equal(shown, script.replace(/^﻿/, '').replace(/\r\n/g, '\n').trimEnd());
  });

  test(`/${page.slug} is served, canonical and tracked like the other pages`, () => {
    const html = read(`public/${page.slug}.html`);
    const rewrites = JSON.parse(read('vercel.json')).rewrites;
    assert.ok(rewrites.some((r) => r.source === `/${page.slug}` && r.destination === `/${page.slug}.html`));
    assert.ok(html.includes(`<link rel="canonical" href="https://nogoon.io/${page.slug}">`));
    assert.equal(html.match(/<title>/g).length, 1);
    const config = html.lastIndexOf("gtag('config'");
    const ph = html.indexOf('<script src="/ph.js" defer></script>');
    assert.ok(config > 0 && ph > config, 'ph.js right after the gtag config');
    assert.ok(html.includes('src="/logo.svg"'));
  });
}
