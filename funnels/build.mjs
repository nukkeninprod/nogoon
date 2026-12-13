#!/usr/bin/env node
// Builds the funnel landing pages: one page per search intent, all ending on
// the same 72-hour free trial and the same $9 checkout.
//
// The words of each page live in funnels/pages-*.mjs. There are two shells:
// - funnels/template.html: the three-block page (pages-core, pages-brands)
// - funnels/template-list.html: the ranked-list page in the home page's
//   design (pages-list). It is derived from public/index.html by
//   funnels/derive-list-template.mjs; run that again when the home page changes.
// This script writes public/<slug>.html for every page and makes sure
// vercel.json has the clean-URL rewrite for it.
//
// Usage: node funnels/build.mjs   (then: npm run sitemap)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import core from './pages-core.mjs';
import brands from './pages-brands.mjs';
import lists from './pages-list.mjs';
import { visuals } from './visuals.mjs';
import { sharedFaq } from './shared.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = path.join(root, 'public');
const SITE = 'https://nogoon.io';
const template = fs.readFileSync(path.join(root, 'funnels/template.html'), 'utf8');
const listTemplate = fs.readFileSync(path.join(root, 'funnels/template-list.html'), 'utf8');
const listCss = fs.readFileSync(path.join(root, 'funnels/list.css'), 'utf8').trimEnd();

const pages = [...core, ...brands, ...lists];

// Pages that already exist by hand and can be linked to from "related".
const EXISTING = {
  'block-porn-permanently': 'Block porn permanently',
  'stop-gooning': 'Stop gooning',
  'ios': 'Block porn on iPhone',
};

const esc = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const REQUIRED = ['slug', 'label', 'title', 'description', 'keywords', 'h1', 'h1Highlight', 'subtitle',
  's1', 's2', 's3', 'midTitle', 'faq', 'finalTitle', 'finalText', 'finalButton', 'related'];

const REQUIRED_LIST = ['slug', 'label', 'title', 'description', 'keywords', 'navLabel', 'h1', 'h1Highlight',
  'subtitle', 'list', 'installTitle', 'faq', 'finalTitle', 'finalText', 'related'];
const REQUIRED_ITEM = ['name', 'kind', 'text', 'off', 'short', 'best', 'visual'];

function check(p) {
  for (const k of p.list ? REQUIRED_LIST : REQUIRED) if (p[k] === undefined) throw new Error(`${p.slug || '?'}: missing "${k}"`);
  if (p.list) {
    for (const k of ['title', 'titleHighlight', 'lead', 'offLabel', 'disclosure', 'countdown', 'items']) {
      if (!p.list[k]) throw new Error(`${p.slug}: list needs "${k}"`);
    }
    for (const it of p.list.items) {
      for (const k of REQUIRED_ITEM) if (!it[k]) throw new Error(`${p.slug}: list entry "${it.name || '?'}" needs "${k}"`);
      if (!visuals[it.visual]) throw new Error(`${p.slug}: unknown visual "${it.visual}"`);
    }
    if (p.list.items.filter(it => it.us).length !== 1 || !p.list.items.at(-1).us) throw new Error(`${p.slug}: nogoon must be the last entry, once`);
  } else for (const s of ['s1', 's2', 's3']) {
    if (!p[s].title || !p[s].text || !p[s].punch) throw new Error(`${p.slug}: ${s} needs title, text, punch`);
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
  const faqPage = {
    '@type': 'FAQPage',
    mainEntity: items.map(f => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  // A list page also describes its ranking, best first.
  const ranking = p.list && {
    '@type': 'ItemList',
    name: p.title,
    itemListOrder: 'https://schema.org/ItemListOrderAscending',
    itemListElement: [...p.list.items].reverse().map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name })),
  };
  const data = ranking
    ? { '@context': 'https://schema.org', '@graph': [faqPage, ranking] }
    : { '@context': 'https://schema.org', ...faqPage };
  return `  <!-- Structured Data -->
  <script type="application/ld+json">
${JSON.stringify(data, null, 2).replace(/</g, '\\u003c').split('\n').map(l => '  ' + l).join('\n')}
  </script>`;
}

function faqHtml(items) {
  return items.map(f => `      <div class="faq-item">
        <div class="faq-q">${esc(f.q)}</div>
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

// ── List pages ─────────────────────────────────────────────────────────────
const anchor = name => 'rank-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The whole ranking on one card, best first.
function glanceHtml(p) {
  const l = p.list;
  const n = l.items.length;
  const rows = [...l.items].reverse().map((it, i) => `            <li><a class="ls-row${it.us ? ' ls-row-us' : ''}" href="#${anchor(it.name)}">
              <span class="ls-row-num">${i + 1}</span>
              <span class="ls-row-name">${esc(it.name)}<small>${esc(it.kind)}</small></span>
              <span class="ls-row-off">${esc(it.short)}</span>
            </a></li>`).join('\n');
  return `      <!-- The short version -->
      <section id="ranking" class="ls-glance">
        <p class="ls-lead">${esc(l.lead)}</p>
        <div class="ls-card">
          <div class="ls-card-head"><span>Rank</span><span>Blocker</span><span>${esc(l.offLabel)}</span></div>
          <ol>
${rows}
          </ol>
        </div>
        <p class="ls-disclosure">${esc(l.disclosure)}</p>
        <!-- ${n} entries, counted down below -->
      </section>

      <p class="ls-countdown">${esc(l.countdown)}</p>
`;
}

// One entry: words on one side, its off switch drawn on the other, sides alternating.
function itemHtml(p, it, i, bySlug) {
  const n = p.list.items.length;
  const rank = n - i;
  const flip = i % 2 === 1;
  const name = it.us
    ? `<span class="relative whitespace-nowrap">
              <span class="relative z-10">${esc(it.name)}</span>
              <span class="absolute -bottom-2 left-0 w-full h-3 bg-blue-100/80 -z-10 transform -rotate-1"></span>
            </span>`
    : esc(it.name);
  let more = '';
  if (it.more) {
    if (!bySlug[it.more.slug]) throw new Error(`${p.slug}: unknown page "${it.more.slug}"`);
    more = `\n          <a class="ls-more" href="/${it.more.slug}">${esc(it.more.text)}</a>`;
  }
  const cta = it.us ? `
          <div class="pt-2 pm-cta-row">
            <a href="#install" class="pm-try-cta inline-flex items-center justify-center px-8 py-4 text-base font-bold text-white transition-all duration-300 transform rounded-full shadow-lg hover:-translate-y-1" data-cta-source="try_free_list_winner">
              Try For Free
              <svg class="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3"></path></svg>
            </a>
            <span class="pm-cta-or">or</span>
            <form class="checkout-form" action="/api/checkout" method="get">
              <button type="submit" class="stripe-buy pm-buy-link" data-buy-location="list_winner">Buy permanent block for $9</button>
            </form>
          </div>` : '';
  return `      <!-- ${rank}. ${esc(it.name)} -->
      <section id="${anchor(it.name)}" class="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-20 items-center relative${it.us ? ' ls-us' : ''}">
        <div class="space-y-6 z-10${flip ? ' lg:order-2' : ''}">
          <div class="ls-rank"><span class="ls-num">${rank}</span><span class="ls-kind">${esc(it.kind)}</span></div>
          <h2 class="text-4xl md:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">${name}</h2>
          <p class="text-xl text-slate-600 leading-relaxed font-medium">${esc(it.text)}</p>
          <div class="ls-off">
            <div class="ls-off-label">${esc(p.list.offLabel)}</div>
            <div class="ls-off-value">${esc(it.off)}</div>
          </div>
          <p class="ls-best"><strong>Best for:</strong> ${esc(it.best)}</p>${more}${cta}
        </div>
        ${visuals[it.visual]()}
      </section>
`;
}

function renderList(p, bySlug) {
  const items = faqItems(p);
  const related = p.related.map(slug => {
    const label = bySlug[slug]?.label || EXISTING[slug];
    if (!label) throw new Error(`${p.slug}: unknown related page "${slug}"`);
    return `<a href="/${slug}">${esc(label)}</a>`;
  });
  const values = {
    meta: meta(p),
    jsonld: jsonld(p, items),
    listCss,
    navLabel: esc(p.navLabel),
    h1: esc(p.h1),
    h1Highlight: esc(p.h1Highlight),
    subtitle: esc(p.subtitle),
    listTitle: esc(p.list.title),
    listTitleHighlight: esc(p.list.titleHighlight),
    marquee: p.list.items.map(it => `<span>${esc(it.name)}</span>`).join(''),
    list: glanceHtml(p) + '\n' + p.list.items.map((it, i) => itemHtml(p, it, i, bySlug)).join('\n'),
    installTitle: esc(p.installTitle),
    faq: faqHtml(items),
    finalTitle: esc(p.finalTitle),
    finalText: esc(p.finalText).replace(/\n/g, '<br>'),
    related: `  <!-- Related pages -->\n  <nav class="ls-related" aria-label="Related pages">\n    ${related.join('\n    ')}\n  </nav>\n\n`,
  };
  const out = listTemplate.replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in values)) throw new Error(`${p.slug}: list template wants "${k}"`);
    return values[k];
  });
  return out;
}

function render(p, bySlug) {
  if (p.list) return renderList(p, bySlug);
  const items = faqItems(p);
  const values = {
    meta: meta(p),
    jsonld: jsonld(p, items),
    h1: esc(p.h1),
    h1Highlight: esc(p.h1Highlight),
    subtitle: esc(p.subtitle),
    s1Title: esc(p.s1.title), s1Text: esc(p.s1.text), s1Punch: esc(p.s1.punch),
    s2Title: esc(p.s2.title), s2Text: esc(p.s2.text), s2Punch: esc(p.s2.punch),
    s3Title: esc(p.s3.title), s3Text: esc(p.s3.text), s3Punch: esc(p.s3.punch),
    shameText: esc(p.shameText || '...and nothing stopped you'),
    blockedText: esc(p.blockedText || '✓ Blocked — nothing here'),
    compare: compareHtml(p),
    extra: extraHtml(p),
    midTitle: esc(p.midTitle),
    faq: faqHtml(items),
    finalTitle: esc(p.finalTitle),
    finalText: esc(p.finalText).replace(/\n/g, '<br>'),
    finalButton: esc(p.finalButton),
    related: relatedHtml(p, bySlug),
  };
  const out = template.replace(/\{\{(\w+)\}\}/g, (m, k) => {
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
