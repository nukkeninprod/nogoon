#!/usr/bin/env node
// Quality gate for the blog, run before anything the SEO agent wrote is published.
//
//   node seo/check.mjs                      every article, house rules only
//   node seo/check.mjs public/blog/a.html   also the stricter rules for these files
//
// House rules (every article): one H1, a title and a description, canonical URL,
// the Google tag and /ph.js in the head, valid JSON-LD, served by a rewrite in
// vercel.json, listed in the sitemap and on the blog index, no broken internal link,
// no link to an adult site, no template placeholder, no duplicate title or description.
// Stricter rules (new or changed files): title 20-70 characters, description 110-160,
// at least 600 words in the article text, at least two
// links to other nogoon pages inside that text, dateModified set and not in the future.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const SITE = 'https://nogoon.io';
const ADULT = /\b(pornhub|xvideos|xhamster|xnxx|redtube|youporn|brazzers|chaturbate|onlyfans|spankbang|eporner|yourporn)\.[a-z]{2,}/i;

export function text(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/g, ' ')
    .replace(/<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// The article text: what follows class="prose" in <article> (the header and rail before it are the
// same on every page), without the generated "Related pages" block.
export function body(html) {
  const article = html.match(/<article[\s\S]*?<\/article>/)?.[0] ?? '';
  const at = article.indexOf('class="prose"');
  return (at < 0 ? article : article.slice(at)).replace(/<!-- funnel-links:start -->[\s\S]*?<!-- funnel-links:end -->/g, ' ');
}

// Links to other nogoon pages written in the article text, outside the shared offers and "Related" lists.
export function bodyLinks(html, slug) {
  const inner = body(html).replace(/<div class="(?:related|method-cta)">[\s\S]*?<\/div>/g, ' ');
  return [...new Set([...inner.matchAll(/href="(\/[a-z][^"#?]*)"/g)].map((x) => x[1]))].filter((h) => h !== `/blog/${slug}`);
}

// Every path the site answers: the home page, rewrite and redirect sources, files in public/.
export function routes(vercel) {
  const set = new Set(['/']);
  for (const r of [...(vercel.rewrites || []), ...(vercel.redirects || [])]) {
    if (!r.source.includes(':') && !r.source.includes('(')) set.add(r.source.replace(/\/$/, '') || '/');
  }
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else set.add('/' + path.relative(pub, p).split(path.sep).join('/'));
    }
  };
  walk(pub);
  return set;
}

export function checkBlog({ strict = [], today = new Date().toISOString().slice(0, 10) } = {}) {
  const errors = [];
  const vercel = JSON.parse(readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const known = routes(vercel);
  const sitemap = readFileSync(path.join(pub, 'sitemap.xml'), 'utf8');
  const index = readFileSync(path.join(pub, 'blog', 'index.html'), 'utf8');
  const strictSet = new Set(strict.map((f) => path.resolve(root, f)));
  const titles = new Map();
  const descs = new Map();

  const files = readdirSync(path.join(pub, 'blog'))
    .filter((f) => f.endsWith('.html') && f !== '_template.html')
    .sort();

  for (const name of files) {
    const file = path.join(pub, 'blog', name);
    const slug = name.replace(/\.html$/, '');
    const isIndex = slug === 'index';
    const url = isIndex ? `${SITE}/blog` : `${SITE}/blog/${slug}`;
    const html = readFileSync(file, 'utf8');
    const err = (m) => errors.push(`blog/${name}: ${m}`);

    const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim() ?? '';
    const desc = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
    const canonical = html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];
    if (!title) err('no <title>');
    // Publishing guard for independently generated articles. A monthly
    // competitor price such as $9.99 is not the former Nogoon offer.
    if (/\$9(?:\.00)?(?![.\d])|\$9\.(?!\d)|pay once to keep|buy (?:the |a )?permanent (?:block|licen[cs]e)/i.test(html)) {
      err('outdated software offer: the app and guide are free, only the optional 1:1 costs $99');
    }
    if (!desc) err('no meta description');
    if (canonical !== url && !(isIndex && canonical === `${url}/`)) err(`canonical is ${canonical}, expected ${url}`);
    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    if (h1 !== 1) err(`${h1} <h1> tags (need exactly 1)`);

    const gtagAt = html.indexOf("gtag('config', 'AW-17897044845')");
    const phAt = html.indexOf('<script src="/ph.js" defer></script>');
    if (gtagAt === -1) err('the Google tag config is missing');
    if (phAt === -1) err('<script src="/ph.js" defer></script> is missing');
    else if (gtagAt !== -1 && phAt < gtagAt) err('/ph.js must come after the Google tag config');
    if (phAt > html.indexOf('</head>')) err('/ph.js must be in <head>');

    let article = null;
    for (const m of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      try {
        const data = JSON.parse(m[1]);
        if (data['@type'] === 'Article' || data['@type'] === 'BlogPosting') article = data;
      } catch {
        err('invalid JSON-LD');
      }
    }

    const pageText = text(html);
    if (/\b(TITLE|META_DESCRIPTION|OG_DESCRIPTION|SLUG)\b|lorem ipsum|\[insert|as an ai\b/i.test(pageText + title + desc)) {
      err('template placeholder or AI boilerplate left in the page');
    }
    if (/\bTODO\b|\bFIXME\b/.test(pageText)) err('TODO or FIXME left in the page');

    if (!isIndex) {
      if (!vercel.rewrites.some((r) => r.source === `/blog/${slug}` && r.destination === `/blog/${slug}.html`)) {
        err(`no rewrite /blog/${slug} -> /blog/${slug}.html in vercel.json`);
      }
      if (!sitemap.includes(`<loc>${url}</loc>`)) err('not listed in public/sitemap.xml (run npm run sitemap)');
      if (!index.includes(`href="/blog/${slug}"`)) err('no card for this article in public/blog/index.html');
    }

    for (const m of html.matchAll(/href="([^"]*)"/g)) {
      const href = m[1];
      if (ADULT.test(href)) err(`links to an adult site: ${href}`);
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      const target = href.replace(/[?#].*$/, '').replace(/\/$/, '') || '/';
      if (!known.has(target)) err(`broken internal link -> ${href}`);
    }

    if (titles.has(title)) err(`same title as blog/${titles.get(title)}`);
    if (descs.has(desc)) err(`same meta description as blog/${descs.get(desc)}`);
    titles.set(title, name);
    descs.set(desc, name);

    if (strictSet.has(file) && !isIndex) {
      if (title.length < 20 || title.length > 70) err(`title is ${title.length} characters (20-70): "${title}"`);
      if (desc.length < 110 || desc.length > 160) err(`meta description is ${desc.length} characters (110-160)`);
      const words = text(body(html)).split(' ').filter(Boolean).length;
      if (words < 600) err(`only ${words} words in the article text (at least 600)`);
      const links = bodyLinks(html, slug);
      if (links.length < 2) err(`only ${links.length} link(s) to other nogoon pages inside the article text (at least 2)`);
      const modified = article?.dateModified;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(modified || '')) err('JSON-LD dateModified is missing');
      else if (modified > today) err(`JSON-LD dateModified ${modified} is in the future`);
      else if (article.datePublished && modified < article.datePublished) err('dateModified is before datePublished');
    }
  }
  return { errors, count: files.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const strict = process.argv.slice(2).filter((f) => /^public\/blog\/[^/]+\.html$/.test(f) && existsSync(path.join(root, f)));
  const { errors, count } = checkBlog({ strict });
  if (errors.length) {
    for (const e of errors) console.error(`FAIL  ${e}`);
    console.error(`\nSEO check failed: ${errors.length} problem(s) on ${count} blog page(s).`);
    process.exit(1);
  }
  console.log(`SEO check passed: ${count} blog page(s), ${strict.length} checked strictly.`);
}
