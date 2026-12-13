// Derives funnels/template-list.html from the home page, so list pages wear
// the home page's design: header, glowing hero, arc, light section, install
// block, FAQ cards, final call to action, footer, tracking and scripts.
//
// Run again whenever public/index.html changes design:
//   node funnels/derive-list-template.mjs && node funnels/build.mjs
// It stops with a clear message if the home page no longer has a piece it cuts on.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let html = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');

function at(needle, from = 0) {
  const i = html.indexOf(needle, from);
  if (i === -1) throw new Error(`derive: home page has no "${needle.slice(0, 60)}"`);
  return i;
}
// Replaces everything from `start` up to (not including) `end`.
function cut(start, end, replacement) {
  const a = at(start);
  const b = at(end, a + start.length);
  html = html.slice(0, a) + replacement + html.slice(b);
}
// Replaces one exact string, which must occur `times` times.
function swap(old, replacement, times = 1) {
  const n = html.split(old).length - 1;
  if (n !== times) throw new Error(`derive: expected ${times} × "${old.slice(0, 60)}", found ${n}`);
  html = html.split(old).join(replacement);
}

// Head: the page's own meta and structured data.
cut('  <!-- Primary Meta -->', '  <!-- Favicon -->', '{{meta}}\n\n');
cut('  <!-- Structured Data -->', '  <link rel="preconnect"', '{{jsonld}}\n');
swap('</head>', '  <style>\n{{listCss}}\n  </style>\n</head>');

// Header: the home page's first link points at a section these pages don't have.
swap('<a href="#how-it-works" class="header-item">How it works</a>', '<a href="#ranking" class="header-item">{{navLabel}}</a>');

// Hero.
swap('Block porn on your PC<br>', '{{h1}}<br>');
swap('<span class="highlight">PERMANENTLY</span>', '<span class="highlight">{{h1Highlight}}</span>');
swap(`Open <strong id="app-name">Terminal</strong>, paste this, hit enter. And it's done.`, '{{subtitle}}');

// Light section: headline, the scrolling strip of names, then the list itself.
swap('Millions of porn sites, <br class="hidden md:block"/>', '{{listTitle}} <br class="hidden md:block"/>');
swap('GONE FOREVER.', '{{listTitleHighlight}}');
swap('<span>OnlyFans</span><span>XVideos</span><span>xHamster</span><span>Brazzers</span><span>RedTube</span><span>Chaturbate</span><span>Pornhub</span>', '{{marquee}}', 2);
cut('      <!-- SECTION 1: Resisting is never enough -->', '      <!-- SECTION 4: Install / Pricing -->', '{{list}}\n');
swap('          Block it for 72 hours free', '          {{installTitle}}');

// FAQ and final call to action.
cut('    <div class="faq-list">', '  </section>\n\n  <!-- Final CTA -->', '    <div class="faq-list">\n{{faq}}    </div>\n');
swap('<h2>Want it blocked forever?</h2>', '<h2>{{finalTitle}}</h2>');
swap('<p>The free trial reverts after 72 hours. The permanent version never does.<br>One payment. One command. Porn gone for good.</p>', '<p>{{finalText}}</p>');
swap('  </div> <!-- End page-content -->', '{{related}}  </div> <!-- End page-content -->');

fs.writeFileSync(path.join(root, 'funnels/template-list.html'), html);
console.log(`derive: funnels/template-list.html written (${html.split('\n').length} lines)`);
