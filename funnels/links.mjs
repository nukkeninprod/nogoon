// Links the hand-made pages to the funnel pages:
// - a page directory in the footer of both home page variants
// - a "Related pages" block at the end of each blog article
//
// Run with: node funnels/links.mjs
// Safe to run again: each block sits between markers and is replaced in place.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import core from './pages-core.mjs';
import brands from './pages-brands.mjs';
import { buildHowto, SLUG as HOWTO, LABEL as HOWTO_LABEL } from './howto.mjs';
import { buildSource } from './source.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => path.join(root, 'public', f);

const labels = {
  // Hand-made funnel pages, not in the generator.
  'block-porn-permanently': 'Block porn permanently',
  // Built from the home page by funnels/howto.mjs.
  [HOWTO]: HOWTO_LABEL,
};
for (const p of [...core, ...brands]) labels[p.slug] = p.label;

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const label = (slug) => {
  if (!labels[slug]) throw new Error(`links: unknown page "${slug}"`);
  return esc(labels[slug]);
};

// Replaces the marked block, or inserts it before `anchor` the first time.
function place(html, name, block, anchor, file) {
  const start = `<!-- ${name}:start -->`;
  const end = `<!-- ${name}:end -->`;
  const marked = (indent) => `${start}\n${block}\n${indent}${end}`;
  const from = html.indexOf(start);
  if (from !== -1) {
    const to = html.indexOf(end, from);
    if (to === -1) throw new Error(`links: ${file} has "${start}" without its end marker`);
    const indent = html.slice(html.lastIndexOf('\n', from) + 1, from);
    return html.slice(0, from) + marked(indent) + html.slice(to + end.length);
  }
  const at = html.indexOf(anchor);
  if (at === -1 || html.indexOf(anchor, at + 1) !== -1) {
    throw new Error(`links: expected exactly one "${anchor}" in ${file}`);
  }
  const lineStart = html.lastIndexOf('\n', at) + 1;
  const indent = html.slice(lineStart, at);
  return html.slice(0, lineStart) + indent + marked(indent) + '\n' + html.slice(lineStart);
}

// ── Home page footer ────────────────────────────────────────────────────────
const directory = [
  ['Block porn', ['block-porn-permanently', 'block-porn-from-yourself', 'porn-blocker', 'best-porn-blocker', 'free-porn-blocker', 'porn-blocker-without-subscription', 'porn-blocker-you-cant-turn-off', 'remove-porn-forever']],
  ['Device and method', ['porn-blocker-for-mac', 'porn-blocker-for-windows', 'block-porn-on-chrome', 'block-porn-on-safari', 'block-porn-on-firefox', 'porn-blocker-dns', 'porn-sites-block-list']],
  ['Quit porn', [HOWTO, 'stop-gooning', 'quit-porn', 'stop-masturbating', 'nofap', 'porn-addiction-test', 'effects-of-porn', 'quit-porn-app']],
  ['Alternatives', ['covenant-eyes-alternative', 'accountable2you-alternative', 'ever-accountable-alternative', 'truple-alternative', 'accountability-app-alternative']],
  ['More alternatives', ['blockerx-alternative', 'canopy-alternative', 'cold-turkey-alternative', 'blocksite-alternative', 'cleanbrowsing-alternative']],
];

const directoryCss = `    /* Page directory in the footer. Written by funnels/links.mjs. */
    .footer-dir {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 2rem 1.5rem;
      max-width: 1040px;
      margin: 0 auto 3rem;
      padding-top: 2.5rem;
      border-top: 1px solid rgba(255,255,255,0.07);
      text-align: left;
    }
    .footer-dir h4 {
      margin: 0 0 0.75rem;
      font-size: 0.6875rem;
      font-weight: 600;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: rgba(255,255,255,0.4);
    }
    .footer-dir a {
      display: block;
      padding: 0.25rem 0;
      font-size: 0.8125rem;
      line-height: 1.4;
      color: rgba(255,255,255,0.6) !important;
      text-decoration: none;
      transition: color 0.2s ease-out;
    }
    .footer-dir a:hover { color: #A1EAFB !important; }
    @media (max-width: 900px) { .footer-dir { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 560px) { .footer-dir { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.75rem 1rem; } }`;

function directoryHtml(tracked) {
  const cols = directory.map(([title, slugs]) => {
    const links = slugs.map((s) => {
      const on = tracked ? ` onclick="if(typeof track==='function')track('nav_click',{location:'footer',label:'${s}'})"` : '';
      return `        <a href="/${s}"${on}>${label(s)}</a>`;
    });
    return `      <div>\n        <h4>${esc(title)}</h4>\n${links.join('\n')}\n      </div>`;
  });
  return `    <nav class="footer-dir" aria-label="nogoon pages">\n${cols.join('\n')}\n    </nav>`;
}

// The ranking copied the previous home footer during build. Refresh both
// copies here so a new directory entry only needs one build → links pass.
const directoryFiles = ['index.html', ...core.filter(p => p.ranking).map(p => p.slug + '.html')];
for (const file of directoryFiles) {
  let html = readFileSync(pub(file), 'utf8');
  // CSS comments, because the block sits inside <style>.
  const cssStart = '/* funnel-links-css:start */';
  const cssEnd = '/* funnel-links-css:end */';
  const css = `${cssStart}\n${directoryCss}\n    ${cssEnd}`;
  const from = html.indexOf(cssStart);
  if (from !== -1) {
    html = html.slice(0, from) + css + html.slice(html.indexOf(cssEnd, from) + cssEnd.length);
  } else {
    const anchor = '    .footer-legal {';
    if (html.split(anchor).length !== 2) throw new Error(`links: expected one "${anchor.trim()}" in ${file}`);
    html = html.replace(anchor, `    ${css}\n${anchor}`);
  }
  html = place(html, 'funnel-links', directoryHtml(true), '<nav class="footer-links"', file);
  writeFileSync(pub(file), html);
}

// The how-to page is the home page with other words: rebuild it now that the
// home page has its final footer.
buildHowto();
// The two pages that show the setup scripts follow the scripts.
buildSource();

// ── Blog articles ───────────────────────────────────────────────────────────
const blog = {
  'k9-web-protection-alternatives': ['porn-blocker-dns', 'porn-blocker-for-mac', 'porn-blocker-for-windows'],
  'is-watching-porn-a-sin-how-to-quit': ['quit-porn', 'block-porn-from-yourself', 'porn-addiction-test'],
  'why-is-porn-so-addictive-how-to-quit': ['quit-porn', 'porn-addiction-test', 'effects-of-porn'],
  'does-porn-cause-anxiety': ['effects-of-porn', 'porn-addiction-test', 'quit-porn'],
  'porn-addiction-withdrawal-symptoms': ['quit-porn', 'porn-addiction-test', 'nofap'],
  'what-happens-when-you-quit-masturbating': ['stop-masturbating', 'nofap', 'quit-porn'],
  'why-do-men-watch-porn-couples': ['quit-porn', 'porn-addiction-test', 'effects-of-porn'],
  'masturbation-addiction-signs': ['stop-masturbating', 'porn-addiction-test', 'nofap'],
  'what-porn-does-to-the-brain': ['effects-of-porn', 'porn-addiction-test', 'quit-porn'],
  'best-apps-to-quit-porn': ['quit-porn-app', 'quit-porn', 'best-porn-blocker'],
  'best-permanent-porn-blocker-2026': ['best-porn-blocker', 'free-porn-blocker', 'block-porn-permanently'],
  'best-porn-blocker-for-couples': ['accountability-app-alternative', 'covenant-eyes-alternative', 'best-porn-blocker'],
  'best-porn-blocker-for-parents': ['canopy-alternative', 'porn-blocker-dns', 'best-porn-blocker'],
  'best-way-to-quit-porn': ['quit-porn', 'block-porn-from-yourself', 'effects-of-porn'],
  'cleanbrowsing-family-filter-setup': ['porn-blocker-dns', 'cleanbrowsing-alternative', 'porn-blocker-for-mac'],
  'covenant-eyes-alternative': ['covenant-eyes-alternative', 'accountability-app-alternative', 'truple-alternative'],
  'hosts-file-block-vs-nogoon': ['porn-sites-block-list', 'porn-blocker-dns', 'porn-blocker'],
  'how-to-actually-quit-porn': ['quit-porn', 'quit-porn-app', 'porn-addiction-test'],
  'how-to-block-porn-forever': ['block-porn-permanently', 'block-porn-from-yourself', 'porn-blocker'],
  'how-to-block-porn-on-chrome-permanently': ['block-porn-on-chrome', 'blocksite-alternative', 'porn-blocker'],
  'how-to-block-porn-on-firefox-permanently': ['block-porn-on-firefox', 'porn-blocker-dns', 'porn-blocker'],
  'how-to-block-porn-on-kids-computer-without-them-knowing': ['porn-blocker-dns', 'cleanbrowsing-alternative', 'canopy-alternative'],
  'how-to-block-porn-on-mac-permanently': ['porn-blocker-for-mac', 'block-porn-on-safari', 'block-porn-permanently'],
  'how-to-block-porn-on-safari-mac': ['block-porn-on-safari', 'porn-blocker-for-mac', 'porn-blocker-dns'],
  'how-to-block-porn-on-windows-11': ['porn-blocker-for-windows', 'block-porn-on-chrome', 'block-porn-permanently'],
  'how-to-break-porn-addiction': ['porn-addiction-test', 'quit-porn', 'block-porn-from-yourself'],
  'how-to-make-porn-blocker-impossible-to-bypass': ['block-porn-from-yourself', 'block-porn-permanently', 'cold-turkey-alternative'],
  'how-to-quit-porn-and-masturbating': ['stop-masturbating', 'quit-porn', 'nofap'],
  'how-to-stop-watching-gay-porn': ['quit-porn', 'block-porn-from-yourself', 'porn-addiction-test'],
  'how-to-block-porn-on-your-phone': ['porn-blocker-dns', 'free-porn-blocker', 'block-porn-from-yourself'],
  'what-is-gooning': ['how-to-stop-gooning', 'stop-gooning', 'porn-addiction-test'],
  'how-to-stop-watching-porn': ['quit-porn', 'block-porn-from-yourself', 'stop-gooning'],
  'is-gooning-a-sin-how-to-quit': ['how-to-stop-gooning', 'quit-porn', 'stop-masturbating'],
  'porn-addiction-recovery-timeline': ['quit-porn', 'porn-addiction-test', 'quit-porn-app'],
  'is-porn-addiction-real-science-2026': ['porn-addiction-test', 'effects-of-porn', 'quit-porn'],
  'is-watching-porn-cheating-couples': ['quit-porn', 'porn-addiction-test', 'accountability-app-alternative'],
  'semen-retention-what-science-says': ['nofap', 'stop-masturbating', 'quit-porn'],
  'nofap-timeline-quit-porn': ['nofap', 'quit-porn', 'porn-addiction-test'],
  'nogoon-vs-bark': ['canopy-alternative', 'best-porn-blocker', 'porn-blocker'],
  'nogoon-vs-blocksite-2026': ['blocksite-alternative', 'block-porn-on-chrome', 'cold-turkey-alternative'],
  'nogoon-vs-cold-turkey': ['cold-turkey-alternative', 'blocksite-alternative', 'block-porn-from-yourself'],
  'nogoon-vs-covenant-eyes': ['covenant-eyes-alternative', 'accountable2you-alternative', 'ever-accountable-alternative'],
  'nogoon-vs-net-nanny': ['canopy-alternative', 'best-porn-blocker', 'porn-blocker'],
  'nogoon-vs-qustodio': ['canopy-alternative', 'best-porn-blocker', 'porn-blocker-for-windows'],
  'porn-blocker-that-cant-be-uninstalled': ['block-porn-from-yourself', 'block-porn-permanently', 'blockerx-alternative'],
  'porn-blocker-without-pause-button': ['block-porn-from-yourself', 'cold-turkey-alternative', 'porn-blocker'],
  'quit-porn-benefits': ['effects-of-porn', 'quit-porn', 'nofap'],
  'quit-porn-forever': ['quit-porn', 'block-porn-permanently', 'nofap'],
  'is-gooning-bad-for-you-how-to-quit': ['how-to-stop-gooning', 'stop-gooning', 'porn-addiction-test'],
  'the-easy-peasy-way-to-quit-porn': ['quit-porn', 'nofap', 'quit-porn-app'],
};

for (const [article, slugs] of Object.entries(blog)) {
  const file = `blog/${article}.html`;
  const links = slugs.map((s) => `      <a href="/${s}">${label(s)}</a>`).join('\n');
  const block = `    <div class="related">\n      <h3>Related pages</h3>\n${links}\n    </div>`;
  const html = readFileSync(pub(file), 'utf8');
  writeFileSync(pub(file), place(html, 'funnel-links', block, '<div class="related">', file));
}

// Every funnel page must be reachable from the home page or an article.
const linked = new Set([...directory.flatMap(([, s]) => s), ...Object.values(blog).flat()]);
const orphans = Object.keys(labels).filter((s) => !linked.has(s));
if (orphans.length) throw new Error(`links: no link to ${orphans.join(', ')}`);

console.log(`links: home directory (${directory.flatMap(([, s]) => s).length} pages) in ${directoryFiles.join(', ')} and ${HOWTO}.html, ${Object.keys(blog).length} articles`);
