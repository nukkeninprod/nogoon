#!/usr/bin/env node
// Builds the funnel landing pages: one page per search intent, all ending on
// the same app download: a 72-hour free block, $9 once to keep it.
//
// The page shell (styles, tracking, download button, chat) lives in
// funnels/template.html. The words of each page live in funnels/pages-*.mjs.
// This script writes public/<slug>.html for every page and makes sure
// vercel.json has the clean-URL rewrite for it.
//
// Usage: node funnels/build.mjs   (then: npm run sitemap)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderComparison } from './compare.mjs';
import { guideSchema, guideHtml } from './guide.mjs';
import core from './pages-core.mjs';
import brands from './pages-brands.mjs';
import { sharedFaq } from './shared.mjs';
import { homeFooter } from './footer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const SITE = 'https://nogoon.io';
const template = fs.readFileSync(path.join(root, 'funnels/template.html'), 'utf8');

const footer = homeFooter();
const baseGuideCss = fs.readFileSync(path.join(root, 'funnels/guide.css'), 'utf8').trimEnd();
const methodCss = fs.readFileSync(path.join(root, 'funnels/dns.css'), 'utf8').trimEnd();
const salesCss = fs.readFileSync(path.join(root, 'funnels/sales.css'), 'utf8').trimEnd();
const focusCss = fs.readFileSync(path.join(root, 'funnels/guide-focus.css'), 'utf8').trimEnd();
const pages = [...core, ...brands];

// Pages that already exist by hand and can be linked to from "related".
const EXISTING = {
  'blog/how-to-block-porn-on-mac-permanently': 'Mac setup guide',
  'blog/how-to-block-porn-on-windows-11': 'Windows 11 and 10 setup guide',
  'blog/how-to-block-porn-forever': 'How to make a computer block last',
  'block-porn-permanently': 'Block porn permanently',
  'ios': 'Block porn on iPhone',
};

const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const BASE_FIELDS = ['slug', 'label', 'title', 'description', 'keywords', 'faq'];
const TEMPLATE_FIELDS = ['h1', 'h1Highlight', 'subtitle', 'midTitle', 'finalTitle', 'finalText', 'related'];

function check(p) {
  const required = BASE_FIELDS.concat(p.ranking ? ['guide', 'subtitle', 'related'] : TEMPLATE_FIELDS);
  for (const k of required) if (p[k] === undefined) throw new Error(`${p.slug || '?'}: missing "${k}"`);
  if (p.ranking) {
    for (const item of p.ranking) {
      for (const field of ['id', 'name', 'kind', 'short', 'text', 'off', 'best']) {
        if (!item[field]) throw new Error(`${p.slug}: missing "${field}" on ${item.name || 'ranked entry'}`);
      }
    }
  } else if (!p.guide) {
    for (const s of ['s1', 's2', 's3']) {
      if (!p[s].title || !p[s].text || !p[s].punch) throw new Error(`${p.slug}: ${s} needs title, text, punch`);
    }
  }
  if (!/^[a-z0-9-]+$/.test(p.slug)) throw new Error(`${p.slug}: bad slug`);
  if (fs.existsSync(path.join(pub, `${p.slug}.html`)) && EXISTING[p.slug]) throw new Error(`${p.slug}: would overwrite a hand-made page`);
}

function meta(p) {
  const url = `${SITE}/${p.slug}`;
  const og = p.ogDescription || p.description;
  return `  <!-- Primary Meta -->
  <title>${esc(p.title)}</title>
  <meta name="description" content="${esc(p.description)}">
  <meta name="keywords" content="${esc(p.keywords.join(', '))}">
  <meta name="author" content="nogoon">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(p.title)}">
  <meta property="og:description" content="${esc(og)}">
  <meta property="og:image" content="${SITE}/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="nogoon">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${url}">
  <meta name="twitter:title" content="${esc(p.title)}">
  <meta name="twitter:description" content="${esc(og)}">
  <meta name="twitter:image" content="${SITE}/og-image.png">`;
}

function faqItems(p) {
  return [...p.faq, ...(p.sharedFaq || ['undo', 'safe', 'slow', 'phone']).map(k => {
    if (!sharedFaq[k]) throw new Error(`${p.slug}: unknown shared FAQ "${k}"`);
    return sharedFaq[k];
  })];
}

function jsonld(p, items) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  const schemas = [data];
  if (p.guide) schemas.push(...guideSchema(p, `${SITE}/${p.slug}`));
  return '  <!-- Structured Data -->\n' + schemas.map(item => `  <script type="application/ld+json">
${JSON.stringify(item, null, 2).replace(/</g, '\\u003c').split('\n').map(l => '  ' + l).join('\n')}
  </script>`).join('\n');
}

function faqHtml(items, interactive) {
  return items.map(f => `      <div class="faq-item">
        ${interactive ? `<button type="button" class="faq-q" aria-expanded="false">${esc(f.q)}</button>` : `<div class="faq-q">${esc(f.q)}</div>`}
        <div class="faq-a">
          <p>${esc(f.a)}</p>
        </div>
      </div>
`).join('');
}

function compareHtml(p) {
  const c = p.compare;
  if (!c) return '';
  const rows = c.rows.map(([label, them, us]) => `          <tr><th scope="row">${esc(label)}</th><td>${esc(them)}</td><td class="fn-us">${esc(us)}</td></tr>`).join('\n');
  return `  <!-- Comparison -->
  <div class="fn-block">
    <h2>${esc(c.title)}</h2>
    <div class="fn-table-wrap">
      <table class="fn-table">
        <thead><tr><th scope="col"></th><th scope="col">${esc(c.them)}</th><th scope="col">nogoon</th></tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
    </div>${c.note ? `\n    <p class="fn-note">${esc(c.note)}</p>` : ''}
  </div>

`;
}

function extraHtml(p) {
  const x = p.extra;
  if (!x) return '';
  const paras = (x.paragraphs || []).map(t => `    <p>${esc(t)}</p>`).join('\n');
  const list = x.list ? `\n    <ul class="fn-list">\n${x.list.map(t => `      <li>${esc(t)}</li>`).join('\n')}\n    </ul>` : '';
  const after = (x.after || []).map(t => `    <p style="margin-top: 1rem;">${esc(t)}</p>`).join('\n');
  const link = x.link ? `\n    <p style="margin-top: 1rem;"><a href="${esc(x.link.href)}" rel="noopener nofollow" target="_blank">${esc(x.link.text)}</a></p>` : '';
  return `  <!-- Extra block -->
  <div class="fn-block">
    <h2>${esc(x.title)}</h2>
${paras}${list}${after ? '\n' + after : ''}${link}
  </div>

`;
}

function relatedHtml(p, bySlug) {
  const links = p.related.map(slug => {
    const label = bySlug[slug]?.label || EXISTING[slug];
    if (!label) throw new Error(`${p.slug}: unknown related page "${slug}"`);
    return `<a href="/${slug}">${esc(label)}</a>`;
  });
  return `  <!-- Related pages -->
  <div class="fn-related">
    ${links.join('\n    ')}
  </div>

`;
}

function guideLinks({ startLabel }) {
  const jump = (id, label) => `<a class="guide-jump" href="#${id}">${esc(label)} <span aria-hidden="true">↓</span></a>`;
  const compare = jump('comparison', 'Compare options');
  if (!startLabel) return `    ${compare}\n`;
  return `    <div class="guide-actions">${jump('choice-1', startLabel)}${compare}</div>\n`;
}

function render(p, bySlug) {
  const items = faqItems(p);
  const guide = p.guide ? guideHtml(p, esc) : '';
  const salesGuide = p.guide?.methods && !p.guide.resolvers;
  const extra = p.guide?.methods ? methodCss + (salesGuide ? '\n' + salesCss : '') :
    p.guide?.focus ? focusCss : '';
  const guideCss = extra ? baseGuideCss + '\n' + extra : baseGuideCss;
  // The ranking uses the live home page shell, as in howto.mjs.
  if (p.ranking) return renderComparison(p, {
    home: fs.readFileSync(path.join(pub, 'index.html'), 'utf8'),
    css: fs.readFileSync(path.join(root, 'funnels/compare.css'), 'utf8').trimEnd(),
    guide, guideCss, related: relatedHtml(p, bySlug), meta: meta(p), faq: items, schema: jsonld(p, items), esc,
  });
  const values = {
    footer,
    meta: meta(p),
    jsonld: jsonld(p, items),
    h1: esc(p.h1),
    h1Highlight: esc(p.h1Highlight),
    subtitle: esc(p.subtitle),
    ...(!p.guide && {
      s1Title: esc(p.s1.title), s1Text: esc(p.s1.text), s1Punch: esc(p.s1.punch),
      s2Title: esc(p.s2.title), s2Text: esc(p.s2.text), s2Punch: esc(p.s2.punch),
      s3Title: esc(p.s3.title), s3Text: esc(p.s3.text), s3Punch: esc(p.s3.punch),
    }),
    guide,
    guideStyle: guide ? `\n  <style>\n${guideCss}\n  </style>` : '',
    guideJump: guide ? guideLinks(p.guide) : '',
    shameText: esc(p.shameText || '...and nothing stopped you'),
    blockedText: esc(p.blockedText || '✓ Blocked — nothing here'),
    compare: compareHtml(p),
    extra: extraHtml(p),
    midTitle: esc(p.midTitle),
    faq: faqHtml(items, p.guide),
    guideExpand: guide ? `\n        q.setAttribute('aria-expanded', String(!wasOpen));` : '',
    finalTitle: esc(p.finalTitle),
    finalText: esc(p.finalText).replace(/\n/g, '<br>'),
    related: relatedHtml(p, bySlug),
  };
  // Keep the normal shell and all three existing CTAs. A guide takes the
  // place of the story illustrations on the non-ranked comparisons.
  // Trim the empty hero spacer in new guides without reformatting older pages.
  const shell = p.guide?.focus || salesGuide ? template.replace(/^[ \t]+$/gm, '') : template;
  const layout = shell.replace(/\{\{storyStart\}\}([\s\S]*?)\{\{storyEnd\}\}/,
    (_, story) => guide ? '  <main>\n{{guide}}\n  </main>\n\n' : story);
  const out = layout.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in values)) throw new Error(`${p.slug}: template wants "${k}"`);
    return values[k];
  });
  if (/\{\{\w+\}\}/.test(out)) throw new Error(`${p.slug}: unfilled placeholder`);
  return out;
}

// ── Build ──────────────────────────────────────────────────────────────────
const bySlug = Object.fromEntries(pages.map(p => [p.slug, p]));
if (Object.keys(bySlug).length !== pages.length) throw new Error('duplicate slug');
pages.forEach(check);

for (const p of pages) fs.writeFileSync(path.join(pub, `${p.slug}.html`), render(p, bySlug));

// Clean-URL rewrites: /slug -> /slug.html (the sitemap script reads these too).
const vercelPath = path.join(root, 'vercel.json');
const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
let added = 0;
for (const p of pages) {
  const source = `/${p.slug}`;
  if (!vercel.rewrites.some(r => r.source === source)) {
    vercel.rewrites.push({ source, destination: `${source}.html` });
    added++;
  }
}
if (added) fs.writeFileSync(vercelPath, JSON.stringify(vercel, null, 2) + '\n');

console.log(`funnels: ${pages.length} pages written, ${added} rewrites added`);
