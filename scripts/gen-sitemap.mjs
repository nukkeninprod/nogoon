#!/usr/bin/env node
// Rebuilds public/sitemap.xml from the pages that actually exist.
//
// A page is listed when it is served (the home page, or the destination of a
// rewrite in vercel.json), the file exists in public/, it is not noindex, and
// it is not disallowed in robots.txt. Each <loc> is the page's own canonical
// URL, and <lastmod> is the date of the last git commit that touched the file.
//
// Usage: npm run sitemap   (or: node scripts/gen-sitemap.mjs)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const SITE = 'https://nogoon.io';

const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
const robots = fs.readFileSync(path.join(pub, 'robots.txt'), 'utf8');
const disallowed = [...robots.matchAll(/^Disallow:\s*(\S+)/gim)].map(m => m[1]);

const files = new Set(['/index.html']);
for (const r of vercel.rewrites || []) {
  if (r.destination.endsWith('.html') && !disallowed.some(d => r.source.startsWith(d))) files.add(r.destination);
}

const today = new Date().toLocaleDateString('en-CA');
const lastmod = rel => {
  try {
    const out = execFileSync('git', ['log', '-1', '--format=%cs', '--', path.join('public', rel)], { cwd: root, encoding: 'utf8' }).trim();
    return out || today;
  } catch { return today; }
};

const entries = [];
for (const rel of files) {
  const file = path.join(pub, rel);
  if (!fs.existsSync(file)) { console.warn(`skip (missing file): ${rel}`); continue; }
  const html = fs.readFileSync(file, 'utf8');
  if (/<meta[^>]+name=["']robots["'][^>]+noindex/i.test(html)) { console.warn(`skip (noindex): ${rel}`); continue; }
  const canon = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i)?.[1];
  const loc = canon && canon.startsWith(SITE) ? canon : SITE + rel.replace(/(index)?\.html$/, '');
  const isHome = loc === SITE + '/';
  const isBlogPost = loc.includes('/blog/') && !loc.endsWith('/blog/');
  entries.push({ loc, lastmod: lastmod(rel), priority: isHome ? '1.0' : isBlogPost ? '0.7' : '0.8' });
}

const seen = new Set();
const uniq = entries.filter(e => !seen.has(e.loc) && seen.add(e.loc));
uniq.sort((a, b) => (b.priority - a.priority) || a.loc.localeCompare(b.loc));

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${uniq.map(e => `  <url>
    <loc>${e.loc}</loc>
    <lastmod>${e.lastmod}</lastmod>
    <priority>${e.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(pub, 'sitemap.xml'), xml);
console.log(`sitemap.xml: ${uniq.length} URLs`);
