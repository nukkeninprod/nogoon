// IndexNow tells Bing which pages changed; the key file must stay served at the site root.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { KEY, SITE, sitemapUrls, urlFor, payload } from '../seo/indexnow.mjs';

const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');
const listed = new Set(sitemapUrls(sitemap));
const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('the key file is in public/ and holds the key', () => {
  const file = new URL(`../public/${KEY}.txt`, import.meta.url);
  assert.ok(existsSync(file));
  assert.equal(readFileSync(file, 'utf8').trim(), KEY);
});

test('the sitemap URLs are read', () => {
  assert.ok(listed.size > 10);
  assert.ok(listed.has(`${SITE}/`));
});

test('a page maps to its canonical URL when the sitemap lists it', () => {
  assert.equal(urlFor('public/index.html', read('public/index.html'), listed), `${SITE}/`);
  assert.equal(urlFor('public/porn-blocker.html', read('public/porn-blocker.html'), listed), `${SITE}/porn-blocker`);
});

test('pages outside the sitemap and non-HTML files are not sent', () => {
  const html = `<link rel="canonical" href="${SITE}/not-listed">`;
  assert.equal(urlFor('public/not-listed.html', html, listed), null);
  assert.equal(urlFor('public/robots.txt', '', listed), null);
  assert.equal(urlFor('api/crm.js', `<link rel="canonical" href="${SITE}/">`, listed), null);
});

test('the payload names the host and the key location', () => {
  assert.deepEqual(payload([`${SITE}/`]), {
    host: 'nogoon.io',
    key: KEY,
    keyLocation: `${SITE}/${KEY}.txt`,
    urlList: [`${SITE}/`],
  });
});

test('an alias must not hold up the whole submission waiting for its canonical to change', () => {
  const alias = 'public/block-porn-permanently.html';
  assert.equal(urlFor(alias, read(alias), listed), null);
  const blog = 'public/blog/index.html';
  assert.equal(urlFor(blog, read(blog), listed), SITE + '/blog/');
});
