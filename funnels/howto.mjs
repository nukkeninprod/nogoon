#!/usr/bin/env node
// Builds /how-to-stop-gooning from the home page, so it wears the home page's
// design: header, glowing hero, arc, light section, install block, FAQ,
// footer, tracking and scripts. Only the words and the middle of the page change.
//
// The page answers one search ("how to stop gooning") with five numbered
// steps. Step one is the product; the other four are honest advice.
//
// funnels/links.mjs runs this after it has written the home page, so the page
// always follows the home page. To run it alone: node funnels/howto.mjs
// For a local look without trackers: node funnels/howto.mjs --preview <output dir>
import { guideLayout } from './guide-layout.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

export const SLUG = 'how-to-stop-gooning';
export const LABEL = 'How to stop gooning';
const SITE = 'https://nogoon.io';

// Returns the page. `preview` removes the trackers, so a local look does not
// send visits to the live statistics.
export function renderHowto({ home, css, preview = false }) {
let html = guideLayout(home, {
  title: 'Start with step one,<br>free for 72 hours',
  copy: 'The block lifts automatically after 72 hours. <br>Repeat it anytime or pay $9 once to keep it on.',
});

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function at(needle, from = 0, hay = html) {
  const i = hay.indexOf(needle, from);
  if (i === -1) throw new Error(`howto: home page has no "${needle.slice(0, 70)}"`);
  return i;
}
function cut(start, end, replacement) {
  const a = at(start);
  const b = at(end, a + start.length);
  html = html.slice(0, a) + replacement + html.slice(b);
}
function swapIn(text, old, replacement, times = 1) {
  const n = text.split(old).length - 1;
  if (n !== times) throw new Error(`howto: expected ${times} × "${old.slice(0, 70)}", found ${n}`);
  return text.split(old).join(replacement);
}
const swap = (old, replacement, times = 1) => { html = swapIn(html, old, replacement, times); };

// ── Words ──────────────────────────────────────────────────────────────────
const page = {
  title: 'How to Stop Gooning: 5 Steps That Don’t Rely on Willpower',
  description: 'Five practical steps to stop gooning for good. Start by blocking porn on your Mac or PC, free for 72 hours, then deal with your phone, your evenings and the urge itself.',
  keywords: ['how to stop gooning', 'stop gooning', 'how to quit gooning', 'how to stop gooning addiction', 'gooning addiction', 'how do i stop gooning'],
  lead: 'Gooning is hard to stop because it is always one click away, and you decide whether to stop at the worst possible moment. <strong>So don’t decide in the moment.</strong> Set things up once, on a good day, so the bad night has nowhere to go.',
  steps: [
    { name: 'Block porn on your computer', hint: 'Free for 72 hours' },
    { name: 'Lock down your phone', hint: 'Someone else holds the passcode' },
    { name: 'Know your hour', hint: 'Plan it before it arrives' },
    { name: 'Let the urge pass', hint: 'It fades if you don’t feed it' },
    { name: 'Tell one person', hint: 'One text, not a confession' },
  ],
  faq: [
    { q: 'What is gooning?', a: 'It is slang for long porn sessions, often hours, where you keep yourself on the edge instead of finishing.' },
    { q: 'Is gooning an addiction?', a: 'It is not a medical diagnosis. What matters is the pattern: if you keep doing it after deciding to stop, and it costs you sleep, work or people, treat it as a real problem. Removing easy access helps, and a doctor or therapist can help with the rest.' },
    { q: 'Will a blocker make me stop on its own?', a: 'No. It removes the easiest path on your computer, which is where long sessions happen. Your phone, your evenings and the urge itself are the other four steps on this page.' },
    { q: 'I already tried blockers and turned them off. Why would this be different?', a: 'Most blockers come with an off switch, a password you chose or an uninstall button. Nogoon’s permanent block has no off switch in the app; reversing it means manually changing system settings. The free 72-hour block lifts by itself, so you can try it first.' },
  ],
  // Answers reused word for word from the home page, so product facts stay in one place.
  homeFaq: ['What happens after the free 72 hours?', 'Can I really not undo this?', 'What about my phone?', 'Is this safe? What does the app actually do?'],
};

// ── Head ───────────────────────────────────────────────────────────────────
const url = `${SITE}/${SLUG}`;
cut('  <!-- Primary Meta -->', '  <!-- Favicon -->', `  <!-- Primary Meta -->
  <title>${esc(page.title)}</title>
  <meta name="description" content="${esc(page.description)}">
  <meta name="keywords" content="${esc(page.keywords.join(', '))}">
  <meta name="author" content="nogoon">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="${url}">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(page.title)}">
  <meta property="og:description" content="${esc(page.description)}">
  <meta property="og:image" content="${SITE}/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="nogoon">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="${url}">
  <meta name="twitter:title" content="${esc(page.title)}">
  <meta name="twitter:description" content="${esc(page.description)}">
  <meta name="twitter:image" content="${SITE}/og-image.png">

`);

// The home page's own answers, by question.
const homeAnswers = {};
for (const m of html.matchAll(/<button type="button" class="faq-q" aria-expanded="false">([\s\S]*?)<\/button>\s*<div class="faq-a">\s*<p>([\s\S]*?)<\/p>/g)) {
  homeAnswers[m[1].trim()] = m[2].trim();
}
const faq = [
  ...page.faq.map(f => ({ q: esc(f.q), a: esc(f.a) })),
  ...page.homeFaq.map(q => {
    if (!homeAnswers[q]) throw new Error(`howto: home page has no answer to "${q}"`);
    return { q, a: homeAnswers[q] };
  }),
];
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const data = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'HowTo',
      name: 'How to stop gooning',
      description: page.description,
      step: page.steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.name, url: `${url}#step-${i + 1}` })),
    },
    {
      '@type': 'FAQPage',
      mainEntity: faq.map(f => ({ '@type': 'Question', name: plain(f.q), acceptedAnswer: { '@type': 'Answer', text: plain(f.a) } })),
    },
  ],
};
cut('  <!-- Structured Data -->', '  <link rel="preconnect"', `  <!-- Structured Data -->
  <script type="application/ld+json">
${JSON.stringify(data, null, 2).replace(/</g, '\\u003c').split('\n').map(l => '  ' + l).join('\n')}
  </script>

`);
// The five-step guide still uses utility classes for its browser illustration.
cut('  <link rel="stylesheet" href="/landing.css">', '  <!-- Google tag', `  <!-- Tailwind CDN for the premium mid section. Preflight is disabled
       so it cannot reset the rest of the landing's typography. -->
  <script src="https://cdn.tailwindcss.com"></script>
  <script>
    tailwind.config = { corePlugins: { preflight: false } };
  </script>


`);
swap('</head>', `  <style>\n${css}\n  </style>\n</head>`);

// ── Header and hero ────────────────────────────────────────────────────────
swap('>How it works</a>', '>The 5 steps</a>');
swap('<span class="lead">Block porn <span>on your PC</span></span>', '<span class="lead">How to stop <span>gooning</span></span>');
swap('<span class="highlight">PERMANENTLY</span>', '<span class="highlight">FOR GOOD</span>');
swap('Install the app. Click one button. Done.', 'Five steps that don’t depend on willpower. The first one is right here.');
swap(`track('download_click',{location:'hero'})`, `track('download_click',{location:'howto_hero'})`);
swap(`track('click_ask_gpt',{location:'hero'})`, `track('click_ask_gpt',{location:'howto_hero'})`);

// ── Light section: headline and the strip of struck-through excuses ────────
swap('Millions of porn sites,', 'You don’t need more willpower,');
swap('GONE FOREVER.', 'JUST FEWER OPTIONS.');
swap('<span>OnlyFans</span><span>XVideos</span><span>xHamster</span><span>Brazzers</span><span>RedTube</span><span>Chaturbate</span><span>Pornhub</span>',
  ['Just five minutes', 'Last time', 'One more tab', 'I’ll quit tomorrow', 'Private window', 'Nobody will know', 'Only tonight'].map(t => `<span>${t}</span>`).join(''), 2);

// ── The five steps ─────────────────────────────────────────────────────────
// Only the how-to guide uses the original browser illustration. Reuse the
// home download and ChatGPT links so the installer and prompts stay in sync.
const headline = html.slice(at('      <h2 class="pm-headline">'), at('      <div class="marquee-wrapper">')).trimEnd();
const domainsStart = at('          <div class="domains">');
const domains = html.slice(domainsStart, at('        </div>\n      </div>\n    </div>', domainsStart)).trimEnd();
const intro = `  <!-- ============================================================
       PREMIUM MID SECTION (ported from idea.html)
       Sits between the hero and the FAQ. Uses Tailwind utilities
       (preflight disabled) + scoped .premium-mid styles.
       ============================================================ -->
  <div class="premium-mid" id="how-it-works">
    <div class="pm-header">
${headline}

      <div class="marquee-wrapper overflow-hidden w-full max-w-7xl mx-auto py-6">
        <div class="marquee-content items-center" aria-hidden="true">
${domains}
        </div>
      </div>
    </div>

    <!-- Main feature sections -->
    <main class="max-w-6xl mx-auto px-6 py-12 flex flex-col gap-32 relative" style="z-index:2;">

`;
const browser = fs.readFileSync(path.join(here, 'howto-browser.html'), 'utf8');
const actionStart = at('            <div class="feature-action">', at('data-section="resisting"'));
const action = html.slice(actionStart, at('          </div>\n        </section>', actionStart)).trimEnd().replace(/^  /gm, '');
const step1 = `      <!-- STEP 1: Block porn on your computer -->
      <section id="step-1" data-section="resisting" class="grid grid-cols-1 lg:grid-cols-2 gap-20 items-center">
        <!-- Left Text Content -->
        <div class="feature-copy z-10">
          <div class="feature-kicker"><span>01</span> Your computer</div>
          <h2>
            Block it <span class="mark relative whitespace-nowrap">
              <span class="relative z-10">before tonight</span>
              <span class="absolute -bottom-2 left-0 w-full h-3 bg-blue-100/80 -z-10 transform -rotate-1"></span>
            </span>
          </h2>
          <p class="text-xl text-slate-600 leading-relaxed font-medium">
            Gooning needs hours of open tabs, so take the tabs away. Nogoon blocks adult sites across browsers on your Mac or PC, even in a private window. Try it free for 72 hours.
          </p>
${swapIn(action, "location:'section_resisting'", "location:'howto_step1'", 2)}
        </div>

${browser}      </section>

`;

const glance = `      <!-- The five steps at a glance -->
      <div class="ht-intro" id="steps">
        <p class="ht-lead">${page.lead}</p>
        <div class="ht-card">
          <ol>
${page.steps.map((s, i) => `            <li><a class="ht-row${i === 0 ? ' ht-row-us' : ''}" href="#step-${i + 1}">
              <span class="ht-num">0${i + 1}</span>
              <span class="ht-name">${esc(s.name)}</span>
              <span class="ht-hint">${esc(s.hint)}</span>
            </a></li>`).join('\n')}
          </ol>
        </div>
      </div>

`;

const rest = `      <!-- STEPS 2 to 5 -->
      <div class="ht-rest">
        <div class="ht-rest-head">
          <div class="feature-kicker"><span>02</span> to 05</div>
          <h2>Then close the other doors</h2>
        </div>
        <div class="ht-steps">
          <article class="ht-step" id="step-2">
            <div class="ht-vis" aria-hidden="true">
              <div class="ht-lock">
                <span class="ht-lock-label">Screen Time passcode</span>
                <span class="ht-dots"><i></i><i></i><i></i><i></i></span>
                <span class="ht-chip">Set by someone you trust</span>
              </div>
            </div>
            <div class="feature-kicker"><span>02</span> Your phone</div>
            <h3>Lock down your phone</h3>
            <p>Nogoon covers your computer, not your phone. On iPhone, add our <a href="/ios">free blocking profile</a> and turn on Screen Time. On Android, use Digital Wellbeing. Then let someone you trust set the passcode, so you can’t undo it at 1 a.m.</p>
          </article>
          <article class="ht-step" id="step-3">
            <div class="ht-vis" aria-hidden="true">
              <div class="ht-clock">
                <span class="ht-time">1:14<small>AM</small></span>
                <span class="ht-chip">Laptop stays in the living room</span>
              </div>
            </div>
            <div class="feature-kicker"><span>03</span> Your evenings</div>
            <h3>Know your hour</h3>
            <p>It is rarely random. Same time, same place, same mood: late, alone, tired or bored. Write down when it usually starts, then decide now what happens at that hour instead. Laptop out of the bedroom, phone charging in another room.</p>
          </article>
          <article class="ht-step" id="step-4">
            <div class="ht-vis" aria-hidden="true">
              <svg class="ht-curve" viewBox="0 0 400 168" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="ht-urge" x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" stop-color="#a1eafb" stop-opacity=".25"/>
                    <stop offset=".38" stop-color="#a1eafb"/>
                    <stop offset="1" stop-color="#a1eafb" stop-opacity=".12"/>
                  </linearGradient>
                </defs>
                <line x1="28" y1="132" x2="372" y2="132" stroke="#8fa6c9" stroke-opacity=".3" stroke-dasharray="3 6"/>
                <path d="M28 126 C 90 124, 110 34, 152 34 S 232 118, 372 128" fill="none" stroke="url(#ht-urge)" stroke-width="3.5" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
                <text x="152" y="24" text-anchor="middle">The urge</text>
                <text x="372" y="152" text-anchor="end">Ten minutes later</text>
              </svg>
            </div>
            <div class="feature-kicker"><span>04</span> The urge</div>
            <h3>Let the urge pass</h3>
            <p>An urge feels like it will only grow. It doesn’t: it rises, peaks and fades when you don’t feed it. Stand up, leave the room, do anything else for ten minutes. With the sites blocked, waiting is the only move left, and waiting works.</p>
          </article>
          <article class="ht-step" id="step-5">
            <div class="ht-vis" aria-hidden="true">
              <div class="ht-chat">
                <span class="me">Trying to quit. Can I text you when it gets hard?</span>
                <span class="them">Anytime.</span>
              </div>
            </div>
            <div class="feature-kicker"><span>05</span> One person</div>
            <h3>Tell one person</h3>
            <p>You don’t need a group or a confession. One friend who knows, and who you can text when it gets hard. If it has taken over your sleep, your work or your relationships, talk to a doctor or a therapist.</p>
          </article>
        </div>
        <p class="ht-honest"><strong>Nogoon does step one.</strong> The other four are yours, and they get easier once the sites are gone.</p>
      </div>

`;

cut('  <main class="premium-mid" id="how-it-works">', '      <!-- SECTION 4: Install / Pricing -->', intro + glance + step1 + rest);

// ── Install block and FAQ ──────────────────────────────────────────────────
swap(`location:'section_install'`, `location:'howto_install'`, 2); // button and its ChatGPT link
cut('    <div class="faq-list">', '  </section>\n\n  </div> <!-- End page-content -->', `    <div class="faq-list">
${faq.map(f => `      <div class="faq-item">
        <button type="button" class="faq-q" aria-expanded="false">${f.q}</button>
        <div class="faq-a">
          <p>${f.a}</p>
        </div>
      </div>`).join('\n')}
    </div>
`);

if (/\{\{\w+\}\}/.test(html)) throw new Error('howto: unfilled placeholder');

// ── Local look only: no visit must reach the live statistics ───────────────
if (preview) {
  cut('  <!-- Google tag (gtag.js) Google Ads + GA4 -->', '  <style>\n/* How-to page', '  <script>window.gtag=function(){};</script>\n');
  swap('  <script defer src="/_vercel/insights/script.js"></script>\n', '');
}

return html;
}

// Writes the page into public/ and makes sure its clean URL exists.
export function buildHowto({ outDir = path.join(root, 'public'), preview = false } = {}) {
  const home = fs.readFileSync(path.join(root, 'public/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(here, 'howto.css'), 'utf8').trimEnd();
  const html = renderHowto({ home, css, preview });
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, `${SLUG}.html`), html);
  if (!preview) {
    const vercelPath = path.join(root, 'vercel.json');
    const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
    const source = `/${SLUG}`;
    if (!vercel.rewrites.some(r => r.source === source)) {
      vercel.rewrites.push({ source, destination: `${source}.html` });
      fs.writeFileSync(vercelPath, JSON.stringify(vercel, null, 2) + '\n');
    }
  }
  return html;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const preview = process.argv[2] === '--preview';
  if (preview && !process.argv[3]) throw new Error('usage: node funnels/howto.mjs --preview <output dir>');
  const html = buildHowto(preview ? { outDir: process.argv[3], preview } : {});
  console.log(`howto: ${SLUG}.html written (${html.split('\n').length} lines${preview ? ', preview without trackers' : ''})`);
}
