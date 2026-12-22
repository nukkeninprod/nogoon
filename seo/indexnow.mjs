#!/usr/bin/env node
// Tells Bing (and the other IndexNow search engines) which pages changed, so
// they crawl them within hours instead of weeks. Bing also feeds ChatGPT search.
//
// Usage:
//   node seo/indexnow.mjs public/blog/foo.html public/porn-blocker.html   changed files
//   node seo/indexnow.mjs --all                                         every URL in the sitemap
//   add --dry-run to print the URLs without sending them
//
// Only pages listed in public/sitemap.xml are sent (served, indexable, canonical).
// A changed page is sent once the live site serves this exact file, so Bing
// never crawls a deploy that is still in progress; it waits up to 5 minutes.
// The key is public by design: Bing checks it at https://nogoon.io/<key>.txt.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = 'https://nogoon.io';
export const KEY = 'c616292584bedcde187d7b341f5cbb98';
const ENDPOINT = 'https://api.indexnow.org/indexnow';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function sitemapUrls(xml) {
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}

// The URL a public/ file is served at: its canonical, if the sitemap lists it.
export function urlFor(file, html, listed) {
  if (!/^public\/.+\.html$/.test(file)) return null;
  const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
  // An alias can point at a different page. Its HTML will never match the
  // canonical response, which otherwise consumes the entire deployment wait.
  if (!canon || !listed.has(canon)) return null;
  const route = new URL(canon).pathname;
  const publishedFile = 'public' + (route.endsWith('/') ? route + 'index.html' :
    route.endsWith('.html') ? route : route + '.html');
  return file === publishedFile ? canon : null;
}

export function payload(urls) {
  return { host: new URL(SITE).host, key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitLive(url, body, deadline) {
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url, { headers: { 'cache-control': 'no-cache' } });
      if (r.ok && (await r.text()) === body) return true;
    } catch {}
    await sleep(15000);
  }
  return false;
}

async function main(args) {
  const dry = args.includes('--dry-run');
  const all = args.includes('--all');
  const files = args.filter((a) => !a.startsWith('--'));
  const listed = new Set(sitemapUrls(fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8')));

  let urls = [];
  if (all) {
    urls = [...listed];
  } else {
    const deadline = Date.now() + 5 * 60 * 1000;
    for (const file of files) {
      const abs = path.join(root, file);
      if (!fs.existsSync(abs)) continue;
      const html = fs.readFileSync(abs, 'utf8');
      const url = urlFor(file, html, listed);
      if (!url) { console.log(`skip (not in the sitemap): ${file}`); continue; }
      if (!dry && !(await waitLive(url, html, deadline))) { console.log(`skip (not live yet): ${url}`); continue; }
      urls.push(url);
    }
  }
  urls = [...new Set(urls)];
  if (!urls.length) { console.log('IndexNow: nothing to send'); return; }
  console.log(`IndexNow: ${urls.length} URL(s)\n${urls.join('\n')}`);
  if (dry) return;

  const r = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify(payload(urls)),
  });
  console.log(`IndexNow answered ${r.status}`);
  if (r.status !== 200 && r.status !== 202) {
    console.log(await r.text());
    process.exit(1);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main(process.argv.slice(2));
}
