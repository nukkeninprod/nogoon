import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const root = new URL('../', import.meta.url);
const blog = new URL('public/blog/', root);
const read = name => readFileSync(new URL(name, blog), 'utf8');
const pages = readdirSync(blog).filter(name => name.endsWith('.html'));

test('all articles, the index and the template share the landing sky and blog assets', () => {
  for (const name of pages) {
    const html = read(name);
    assert.match(html, /href="\/blog\/blog\.css"/, name);
    assert.match(html, /<canvas class="signal" aria-hidden="true">/, name);
    assert.match(html, /<script defer src="\/home\.js"><\/script>/, name);
    assert.match(html, /<script defer src="\/blog\/blog\.js"><\/script>/, name);
    assert.match(html, /gtag\('config', 'G-0TPCRYPNQT'\);\s*<\/script>\s*<script src="\/ph\.js" defer><\/script>/, name);
    assert.match(html, /function track\(name, data\)[^}]+gtag\('event', name, data\)/, name);
    if (name === 'index.html') continue;
    assert.match(html, /<article>[\s\S]+<h1>.+<\/h1>[\s\S]+class="contents"[\s\S]+class="prose">[\s\S]+<h2>/, name);
    assert.match(html, /class="cta-btn-primary"/, name);
    assert.doesNotMatch(html, /<div class="breadcrumb">/, name);
  }
  assert.match(read('blog.js'), /track\('click_blog_cta'/);
});

test('each article is discoverable in the static index without JavaScript', () => {
  const index = read('index.html');
  const links = [...index.matchAll(/<a class="post-card" href="\/blog\/([^"]+)">([\s\S]*?)<\/a>/g)];
  const names = pages.filter(name => !['index.html', '_template.html'].includes(name));
  assert.deepEqual(links.map(([, slug]) => slug + '.html').sort(), names.sort());
  for (const [, slug, card] of links) {
    assert.match(card, /<h2>.+<\/h2>/, slug);
    assert.match(card, /class="post-meta">[^<]+/, slug);
  }
});

test('the post generator keeps the new layout and substitutes the article title and date', t => {
  const dir = mkdtempSync(join(tmpdir(), 'nogoon-blog-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, 'public/blog'), { recursive: true });
  for (const file of ['new-post.cjs', 'public/blog/_template.html']) {
    copyFileSync(new URL(file, root), join(dir, file));
  }
  writeFileSync(join(dir, 'vercel.json'), '{"rewrites":[]}');
  writeFileSync(join(dir, 'public/sitemap.xml'), '<urlset></urlset>');
  execFileSync(process.execPath, ['new-post.cjs', 'sample-guide', 'A guide to browser settings'], { cwd: dir });
  const html = readFileSync(join(dir, 'public/blog/sample-guide.html'), 'utf8');
  assert.match(html, /<h1>A guide to browser settings<\/h1>/);
  assert.match(html, /class="meta">[^<]+ · 5 min read/);
  assert.match(html, /class="prose">/);
  assert.match(html, /src="\/blog\/blog.js"/);
  assert.doesNotMatch(html, /Best Permanent Porn Blocker 2026|\/blog\/SLUG/);
});
