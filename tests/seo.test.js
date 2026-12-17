// The SEO agent publishes on its own, so what it may change is tested here.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkVercel, checkLinks, checkChanges } from '../seo/guard.mjs';
import { checkBlog, body, bodyLinks } from '../seo/check.mjs';

const vercel = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
const links = readFileSync(new URL('../funnels/links.mjs', import.meta.url), 'utf8');
const json = (v) => JSON.stringify(v, null, 2) + '\n';

test('vercel.json: appending a blog rewrite is allowed', () => {
  const v = JSON.parse(vercel);
  v.rewrites.push({ source: '/blog/new-guide', destination: '/blog/new-guide.html' });
  assert.deepEqual(checkVercel(vercel, json(v)), []);
});

test('vercel.json: any other change is refused', () => {
  const cases = [
    (v) => v.rewrites.push({ source: '/pricing', destination: '/pricing.html' }),
    (v) => v.rewrites.push({ source: '/blog/a', destination: '/api/crm' }),
    (v) => v.rewrites.unshift({ source: '/blog/a', destination: '/blog/a.html' }),
    (v) => v.rewrites.pop(),
    (v) => (v.rewrites[0].destination = 'https://example.com/'),
    (v) => v.redirects.push({ source: '/x', destination: '/y', permanent: true }),
    (v) => (v.headers = []),
  ];
  for (const change of cases) {
    const v = JSON.parse(vercel);
    change(v);
    assert.notDeepEqual(checkVercel(vercel, json(v)), [], String(change));
  }
});

test('funnels/links.mjs: a new line in the blog map is allowed', () => {
  const after = links.replace("const blog = {\n", "const blog = {\n  'new-guide': ['quit-porn', 'porn-blocker'],\n");
  assert.deepEqual(checkLinks(links, after), []);
});

test('funnels/links.mjs: other edits are refused', () => {
  const edits = [
    links.replace("'best-apps-to-quit-porn': ['quit-porn-app',", "'best-apps-to-quit-porn': ['porn-blocker',"),
    links.replace('const directory = [', "const directory = [\n  ['Extra', ['porn-blocker']],"),
    links.replace("const blog = {\n", "const blog = {\n  'x': ['a'],\n  console.log('hi'),\n"),
    links + '\nconsole.log("extra");\n',
  ];
  for (const after of edits) assert.notDeepEqual(checkLinks(links, after), []);
});

test('only blog files, the sitemap and the two lists may change', () => {
  const read = () => '';
  const ok = checkChanges(
    [
      { status: 'A', path: 'public/blog/new-guide.html' },
      { status: 'M', path: 'public/blog/index.html' },
      { status: 'M', path: 'public/sitemap.xml' },
    ],
    read,
    'origin/main',
  );
  assert.deepEqual(ok.errors, []);
  assert.deepEqual(ok.articles, ['public/blog/new-guide.html', 'public/blog/index.html']);

  for (const file of [
    { status: 'M', path: 'public/index.html' },
    { status: 'M', path: 'public/ph.js' },
    { status: 'A', path: 'api/new.js' },
    { status: 'M', path: '.github/workflows/seo-publish.yml' },
    { status: 'M', path: 'seo/check.mjs' },
    { status: 'M', path: 'public/blog/_template.html' },
    { status: 'D', path: 'public/blog/quit-porn-forever.html' },
    { status: 'A', path: 'public/blog/sub/page.html' },
    { status: 'A', path: 'public/porn-blocker-2.html' },
  ]) {
    assert.notDeepEqual(checkChanges([file], read, 'origin/main').errors, [], file.path);
  }
});

test('the blog as it stands passes the house rules', () => {
  const { errors, count } = checkBlog();
  assert.deepEqual(errors, []);
  assert.ok(count > 30);
});

test('only links written in the article text count, not the reader header or the related lists', () => {
  const template = readFileSync(new URL('../public/blog/_template.html', import.meta.url), 'utf8');
  assert.deepEqual(bodyLinks(template, 'sample'), []);
  assert.doesNotMatch(body(template), /All articles|class="masthead"/);
  const one = template.replace('<div class="prose">', '<div class="prose"><p>See <a href="/porn-blocker-dns">DNS blocking</a>.</p>');
  assert.deepEqual(bodyLinks(one, 'sample'), ['/porn-blocker-dns']);
  const two = one.replace('</a>.</p>', '</a> and <a href="/blog/how-to-block-porn-forever">this guide</a>.</p>');
  assert.deepEqual(bodyLinks(two, 'sample'), ['/porn-blocker-dns', '/blog/how-to-block-porn-forever']);
});
