// Links the hand-made pages to the funnel pages:
// - one directory in every public footer, including the blog template
// - a "Related pages" block at the end of each blog article
//
// Run with: node funnels/links.mjs
// Safe to run again: each block sits between markers and is replaced in place.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import core from './pages-core.mjs';
import brands from './pages-brands.mjs';
import { buildHowto, SLUG as HOWTO, LABEL as HOWTO_LABEL } from './howto.mjs';
import { buildSource } from './source.mjs';
import { homeFooter } from './footer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => path.join(root, 'public', f);

const labels = {
  // Hand-made funnel pages, not in the generator.
  'block-porn-permanently': 'Can a block be permanent?',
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
  ['Block porn', ['block-porn-permanently', 'block-porn-from-yourself', 'porn-blocker', 'best-porn-blocker', 'free-porn-blocker', 'porn-blocker-without-subscription', 'porn-blocker-you-cant-turn-off', 'remove-porn-forever'],
    'M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5Z M8.5 11.5l2.4 2.4 4.7-5'],
  ['Device guides', ['porn-blocker-for-mac', 'porn-blocker-for-windows', 'block-porn-on-chrome', 'block-porn-on-safari', 'block-porn-on-firefox', 'porn-blocker-dns', 'porn-sites-block-list'],
    'M10 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1M6 21h5m-2-4v4 M16 9h4a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z M17.6 18h.8'],
  ['Quit porn', [HOWTO, 'stop-gooning', 'quit-porn', 'stop-masturbating', 'nofap', 'porn-addiction-test', 'effects-of-porn', 'quit-porn-app'],
    'M2 18h20M6 21h12m-6-18v4M5 6l2 2m12-2-2 2M2 12l2 1m18-1-2 1M6 18a6 6 0 0 1 12 0'],
  ['Accountability', ['covenant-eyes-alternative', 'accountable2you-alternative', 'ever-accountable-alternative', 'truple-alternative', 'accountability-app-alternative'],
    'M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM2 20v-1a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v1 M16 4a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1'],
  ['Other blockers', ['blockerx-alternative', 'canopy-alternative', 'cold-turkey-alternative', 'blocksite-alternative', 'cleanbrowsing-alternative'],
    'M12 2 2 7l10 5 10-5-10-5ZM2 12l10 5 10-5M2 17l10 5 10-5'],
];

function directoryHtml(tracked) {
  const cols = directory.map(([title, slugs, icon]) => {
    const links = slugs.map((s) => {
      const on = tracked ? ` onclick="if(typeof track==='function')track('nav_click',{location:'footer',label:'${s}'})"` : '';
      return `        <a href="/${s}"${on}>${label(s)}</a>`;
    });
    return `      <details open>
        <summary><svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icon}"/></svg>${esc(title)}</summary>
${links.join('\n')}
      </details>`;
  });
  return `    <nav class="footer-dir" aria-label="nogoon pages">\n${cols.join('\n')}\n    </nav>`;
}

// The ranking copied the previous home footer during build. Refresh both
// copies here so a new directory entry only needs one build → links pass.
const directoryFiles = ['index.html', ...core.filter(p => p.ranking).map(p => p.slug + '.html')];
for (const file of directoryFiles) {
  let html = readFileSync(pub(file), 'utf8');
  html = place(html, 'funnel-links', directoryHtml(true), '<div class="footer-base"', file);
  writeFileSync(pub(file), html);
}

// The how-to page is the home page with other words: rebuild it now that the
// home page has its final footer.
buildHowto();
// The two pages that show the setup scripts follow the scripts.
buildSource();

// Copy the refreshed footer even when a new label was added after the last
// build. The template and source renderer also include it on standalone builds.
const footer = homeFooter();
const otherPages = [
  'method.html', 'free.html', 'session.html',
  ...readdirSync(pub('method')).filter(f => f.endsWith('.html')).map(f => 'method/'+f),
  'about.html', 'pricing.html', 'ios.html', 'block-porn-permanently.html',
  'privacy.html', 'terms.html', 'windows-install.html',
  ...[...core, ...brands].filter(p => !p.ranking).map(p => p.slug + '.html'),
  ...readdirSync(pub('blog')).filter(f => f.endsWith('.html')).map(f => 'blog/' + f),
];
for (const file of otherPages) {
  const html = readFileSync(pub(file), 'utf8');
  const blocks = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/g);
  if (blocks?.length !== 1) throw new Error(`links: expected one footer in ${file}`);
  if (blocks[0] !== footer) writeFileSync(pub(file), html.replace(blocks[0], () => footer));
}

// ── Blog articles ───────────────────────────────────────────────────────────
const blog = {
  'is-edging-bad-for-you': ['how-to-stop-gooning', 'stop-masturbating', 'effects-of-porn'],
  'does-masturbation-affect-muscle-growth': ['stop-masturbating', 'nofap', 'effects-of-porn'],
  'porn-addiction-support-groups-quit': ['quit-porn', 'porn-addiction-test', 'quit-porn-app'],
  'compulsive-sexual-behavior-disorder-addiction': ['porn-addiction-test', 'quit-porn', 'effects-of-porn'],
  'does-masturbation-cause-acne': ['stop-masturbating', 'effects-of-porn', 'quit-porn'],
  'does-masturbation-cause-hair-loss': ['stop-masturbating', 'effects-of-porn', 'quit-porn'],
  'porn-escalation-quit': ['quit-porn', 'effects-of-porn', 'porn-addiction-test'],
  'is-it-normal-to-masturbate-every-day': ['stop-masturbating', 'quit-porn', 'effects-of-porn'],
  'how-much-porn-is-too-much': ['porn-addiction-test', 'quit-porn', 'effects-of-porn'],
  'wife-watches-porn-couples': ['quit-porn', 'porn-addiction-test', 'block-porn-from-yourself'],
  'does-porn-lower-testosterone': ['quit-porn', 'effects-of-porn', 'stop-masturbating'],
  'porn-and-adhd-how-to-quit': ['quit-porn', 'porn-addiction-test', 'effects-of-porn'],
  'porn-guilt-how-to-quit': ['quit-porn', 'porn-addiction-test', 'effects-of-porn'],
  'porn-addiction-in-women': ['quit-porn', 'porn-addiction-test', 'effects-of-porn'],
  'how-to-block-porn-on-youtube': ['block-porn-from-yourself', 'porn-blocker-dns', 'porn-blocker'],
  'teen-porn-addiction-parents': ['effects-of-porn', 'porn-blocker', 'porn-blocker-dns'],
  'porn-addiction-treatment-options': ['porn-addiction-test', 'quit-porn', 'quit-porn-app'],
  'porn-addiction-statistics': ['porn-addiction-test', 'quit-porn', 'effects-of-porn'],
  'porn-relapse-how-to-quit': ['quit-porn', 'porn-addiction-test', 'quit-porn-app'],
  'how-to-stop-thinking-about-porn-quit': ['quit-porn', 'porn-addiction-test', 'how-to-stop-gooning'],
  'does-porn-cause-depression': ['effects-of-porn', 'porn-addiction-test', 'quit-porn'],
  'porn-addiction-symptoms': ['porn-addiction-test', 'quit-porn', 'effects-of-porn'],
  'is-porn-bad-for-you': ['effects-of-porn', 'porn-addiction-test', 'quit-porn'],
  'how-porn-affects-relationships-couples': ['effects-of-porn', 'quit-porn', 'porn-addiction-test'],
  'best-porn-blocker-for-christians': ['covenant-eyes-alternative', 'accountability-app-alternative', 'free-porn-blocker'],
  'can-freedom-or-opal-block-porn': ['blocksite-alternative', 'porn-blocker-you-cant-turn-off', 'free-porn-blocker'],
  'how-to-block-porn-on-reddit': ['block-porn-from-yourself', 'porn-blocker-dns', 'porn-sites-block-list'],
  'how-to-block-porn-on-twitter-x': ['block-porn-from-yourself', 'porn-sites-block-list', 'porn-blocker'],
  'how-to-block-porn-on-wifi-router': ['porn-blocker-dns', 'porn-blocker', 'block-porn-from-yourself'],
  'ai-girlfriend-addiction-how-to-quit': ['quit-porn', 'how-to-stop-gooning', 'porn-addiction-test'],
  'how-to-block-ai-porn-generators': ['porn-blocker-dns', 'porn-sites-block-list', 'block-porn-from-yourself'],
  'how-to-lock-safesearch': ['porn-blocker-dns', 'block-porn-on-chrome', 'block-porn-from-yourself'],
  'how-to-block-onlyfans': ['porn-sites-block-list', 'block-porn-from-yourself', 'porn-blocker-for-mac'],
  'porn-blocker-partner-holds-the-password': ['block-porn-from-yourself', 'porn-blocker-you-cant-turn-off', 'block-porn-permanently'],
  'parental-controls-vs-porn-blocker-for-adults': ['block-porn-from-yourself', 'porn-blocker-for-mac', 'porn-blocker-for-windows'],
  'how-nogoon-works': ['free-porn-blocker', 'porn-blocker-for-mac', 'porn-blocker-for-windows'],
  'how-do-porn-blockers-work': ['porn-blocker', 'porn-blocker-dns', 'free-porn-blocker'],
  'do-porn-blockers-actually-work': ['porn-blocker-you-cant-turn-off', 'block-porn-from-yourself', 'porn-blocker'],
  'do-porn-blockers-work-in-incognito': ['porn-blocker-you-cant-turn-off', 'block-porn-on-chrome', 'porn-blocker-dns'],
  'is-nogoon-worth-it': ['free-porn-blocker', 'porn-blocker-dns', 'porn-blocker-without-subscription'],
  'porn-blocker-prices-compared': ['porn-blocker-without-subscription', 'best-porn-blocker', 'covenant-eyes-alternative'],
  'how-to-help-someone-with-porn-addiction': ['quit-porn', 'porn-addiction-test', 'block-porn-from-yourself'],
  'husband-watches-porn-couples': ['quit-porn', 'porn-addiction-test', 'block-porn-from-yourself'],
  'does-porn-cause-erectile-dysfunction': ['effects-of-porn', 'quit-porn', 'porn-addiction-test'],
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
  'how-to-block-porn-forever': ['block-porn-from-yourself', 'porn-blocker-for-mac', 'porn-blocker-for-windows', 'porn-blocker-dns', 'porn-blocker-you-cant-turn-off', 'porn-blocker-without-subscription', 'free-porn-blocker'],
  'how-to-block-porn-on-chrome-permanently': ['block-porn-on-chrome', 'blocksite-alternative', 'porn-blocker'],
  'how-to-block-porn-on-firefox-permanently': ['block-porn-on-firefox', 'porn-blocker-dns', 'porn-blocker'],
  'how-to-block-porn-on-kids-computer-without-them-knowing': ['porn-blocker-dns', 'cleanbrowsing-alternative', 'canopy-alternative'],
  'how-to-block-porn-on-mac-permanently': ['porn-blocker-for-mac', 'porn-blocker-dns', 'porn-blocker-you-cant-turn-off', 'porn-blocker-without-subscription', 'free-porn-blocker'],
  'how-to-block-porn-on-safari-mac': ['block-porn-on-safari', 'porn-blocker-for-mac', 'porn-blocker-dns'],
  'how-to-block-porn-on-windows-11': ['porn-blocker-for-windows', 'porn-blocker-dns', 'porn-blocker-you-cant-turn-off', 'porn-blocker-without-subscription', 'free-porn-blocker'],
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
  'hardstop-alternative': ['free-porn-blocker', 'porn-blocker-without-subscription', 'best-porn-blocker'],
  'covenant-eyes-vs-canopy': ['covenant-eyes-alternative', 'canopy-alternative', 'accountability-app-alternative'],
  'covenant-eyes-vs-blockerx': ['covenant-eyes-alternative', 'blockerx-alternative', 'accountability-app-alternative'],
  'covenant-eyes-vs-ever-accountable': ['covenant-eyes-alternative', 'ever-accountable-alternative', 'accountability-app-alternative'],
  'covenant-eyes-vs-truple': ['covenant-eyes-alternative', 'truple-alternative', 'accountability-app-alternative'],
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

console.log(`links: home directory (${directory.flatMap(([, s]) => s).length} pages) in ${directoryFiles.join(', ')} and ${HOWTO}.html, ${otherPages.length} other pages including the blog template, 2 source pages, ${Object.keys(blog).length} articles`);
