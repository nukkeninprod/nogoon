import fs from 'node:fs';
import { homeFooter } from './footer.mjs';
import { overview, intro, limits, service, chapters } from './method-content.mjs';
import { FREE_KEY } from '../lib/free.js';

const root = new URL('../public/', import.meta.url);
const base = 'https://nogoon.io';
const put = (file, content) => fs.writeFileSync(new URL(file, root), content.trim().replace(/ +$/gm, '') + '\n');
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const nav = path => `<header class="mast frame"><a href="/" aria-label="Nogoon home"><img src="/logo.svg" width="130" height="29" alt="Nogoon"></a><nav aria-label="Main navigation"><a href="/method"${path==='method'?' aria-current="page"':path.startsWith('method/')?' aria-current="true"':''}>Method</a><a href="/pricing">Pricing</a><a class="call" href="/session"${path==='session'?' aria-current="page"':''}>1:1 setup <span>↗</span></a></nav></header>`;
const support = '<a href="mailto:support@nogoon.io">support@nogoon.io</a>';
const icons = {
  recovery: 'M4 10a8.5 8.5 0 1 1 1.8 8M4 4v6h6M12 8v5l3 2',
  mac: 'M4 16V6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v10ZM2 19h20',
  iphone: 'M8 2h8q2 0 2 2v16q0 2-2 2H8q-2 0-2-2V4q0-2 2-2M11 5h2M11 19h2',
  'home-network': 'M2 8q10-9 20 0M5 12q7-6.5 14 0M8.5 16q3.5-3.5 7 0M12 19h.01',
  'trusted-person': 'M15 9a5.5 5.5 0 1 1 4 5L12 21H6v-5l7-7zM18 7h.01M7 17l2 2',
  testing: 'm4 13 5 5L20 6',
  limitations: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M12 11v5m0-9v.3',
  changelog: 'M6 3h12q2 0 2 2v14q0 2-2 2H6q-2 0-2-2V5q0-2 2-2M8 8h8M8 12h8M8 16h4',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  video: 'M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M16 10l6-4v12l-6-4',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  down: 'M6 9l6 6 6-6',
  copy: 'M9 10a2 2 0 0 1 2-2h8q2 0 2 2v9q0 2-2 2h-8q-2 0-2-2zM5 16q-2 0-2-2V5q0-2 2-2h8q2 0 2 2',
};
const icon = id => `<svg class="symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[id]}"/></svg>`;
const number = i => String(i+1).padStart(2,'0');
const share = path => `<div class="share"><button type="button" data-copy="${base}/method${path}" aria-live="polite">${icon('copy')}Copy link</button><span hidden>${base}/method${path}</span></div>`;
const offer = { '@type':'Offer',price:'99.00',priceCurrency:'USD',url:base+'/session' };
const info = { '@type':'Service', name:'Nogoon 1:1 setup session',description:service,provider:{'@type':'Organization',name:'Nogoon'},offers:offer };
const key = `<div class="key"><code>${FREE_KEY}</code><button type="button" aria-live="polite" data-copy="${FREE_KEY}">Copy key</button></div>`;
const prompt = (chapter, url) => `I’m following ${chapter ? 'the '+chapter.short+' chapter of ' : ''}The NoGoon Method (${url}). Can you ask which device and OS I use, explain recovery and help me test one reversible step at a time? I’ll make the changes myself. Please don’t ask for passwords. Stop before any erase, lock or account change. If the link won’t open, I can paste the text.`;
const ai = (chapter, url) => `<div class="frame resources"><a class="text-link" href="${url.slice(base.length)}">${icon('book')} Read as plain text ↗</a>
  <details id="ai" data-section="ai">
    <summary>Follow along with an assistant ${icon('down')}</summary>
    <div class="prompt"><p>${esc(prompt(chapter,url))}</p><button class="primary" data-copy="prompt" aria-live="polite">Copy prompt</button>
    <div class="providers"><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT ↗</a><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude ↗</a><a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Gemini ↗</a></div></div>
  </details></div>`;
function page(path, title, description, body, schema, markdown) {
  const session = path === 'session';
  const image = base + (markdown ? '/og-method.png' : '/og-image.png');
  const canonical = base+'/'+path;
  const home = fs.readFileSync(new URL('index.html',root),'utf8');
  const analytics = home.slice(home.indexOf('  <!-- Google tag'), home.indexOf('  <!-- Reddit Pixel')).trimEnd();
  put(path+'.html',`<!DOCTYPE html>
<html lang="en" id="top"><head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  ${session ? '<script src="/entry.js"></script>' : ''}
  <title>${esc(title)} | Nogoon</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${canonical}">
  ${markdown ? ' <link rel="alternate" type="text/markdown" href="'+canonical+'.md">' : ''}
  <meta property="og:url" content="${canonical}">
  <meta property="og:title" content="${esc(title)} | Nogoon">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:image" content="${image}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${markdown ? 'The NoGoon Method for Mac, iPhone and home Wi-Fi' : 'Nogoon free desktop blocker and guide'}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
  <meta property="og:type" content="website">
  <meta name="theme-color" content="#07152f">
  <link rel="icon" href="/shield.svg" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;450;500;600;650;700;750;800;850&amp;display=swap">
  <link rel="stylesheet" href="/method.css">
  <link rel="stylesheet" href="/footer.css">
  <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',...schema,url:canonical}).replaceAll('<','\\u003c')}</script>
${analytics}
  <script>
    function track(name, data) {
      const payload = Object.assign({}, data, window.ngWebContext?.(name, data || {}));
      if (typeof gtag === 'function') gtag('event', name, payload);
    }
  </script>
  <script defer src="/method.js"></script>
</head>
<body class="${session?'session':'reader'}">
  <main><div class="sky">${nav(path)}${body}</main>
  ${homeFooter()}

</body></html>`);
}
const stepLinks = {
  mac: { 'Start with one network': ['Get the free desktop app', '/'] },
  iphone: { 'Check mobile data': ['View the removable iPhone profile', '/ios'] },
  'trusted-person': { 'Decide together': ['Plan independent recovery', '/method/recovery'] },
};
function relatedStep(c,name,markdown=false){
  const link = stepLinks[c.id]?.[name];
  if (!link) return '';
  const [label,path] = link;
  return markdown ? ` [${label}](${base}${path})` : `<a href="${path}">${label} →</a>`;
}
function md(c) {
  return `## ${c.title}

${base}/method/${c.id}

${c.story}

**Recovery first.** ${c.undo}

${c.steps.map(([name, text],i) => (i+1)+'. **'+name+'.** '+text+relatedStep(c,name,true)).join('\n\n')}

**Check.** ${c.test}
${c.source ? '\nReference · ['+c.source[0]+']('+c.source[1]+')\n':''}`;
}
const call = `<aside class="frame assist"><div><div class="tag">Optional · 60 minutes · $99 USD</div><h2>Want to do it together?</h2><p>Work through the same free steps on a video call with the founder. You keep control of your device and your passwords.</p></div><a class="primary" href="/session">${icon('video')} See available times</a></aside>`;

const directory = `<section id="chapters" class="frame chapters">
  <div class="guide-intro"><div class="tag">The free guide</div><h2>Choose your<br> next step.</h2>
  <p>Start with recovery. Pick the devices you use, then check what gets through.</p>
  <a class="app-route" href="/">${icon('mac')}<span>Just one computer?<small>Free Mac or Windows app →</small></span></a></div>
  <div class="list">${chapters.map((c,i)=>`<a data-guide="${c.id}" href="/method/${c.id}"><small>${number(i)}</small>${icon(c.id)}<span>${c.title}<small>${c.short} · ${c.steps.length} ${i<6?'steps':'notes'}</small></span>${icon('arrow')}</a>`).join('')}</div>
  </section>`;
function reader(c,i){
  const n = chapters[i+1], prev = chapters[i-1];
  const links = chapters.map((l,j)=>`<a data-guide="${l.id}" href="/method/${l.id}"${l===c?' aria-current="page"':''}><small>${number(j)}</small>${l.short}</a>`).join('');
  return `<div class="frame chapter-head">
    <div class="crumb"><a href="/method#chapters">The NoGoon Method</a><span>/</span>${c.short}</div>
    <div class="chapter-content"><div><h1>${esc(c.title)}<em>.</em></h1><p>${esc(c.story)}</p></div>
    <div aria-hidden="true" class="chapter-emblem">${icon(c.id)}</div></div>
    <div class="chapter-bar"><div class="tag">Chapter ${number(i)} / ${number(chapters.length-1)} · ${c.group}</div>${share('/'+c.id)}</div>
  </div></div>
  <article class="frame reading">
    <aside><nav aria-label="Chapters"><a href="/method#chapters" class="book-title">${icon('book')} All chapters</a>${links}</nav>
    <details class="compact"><summary>${icon('book')} All chapters ${icon('down')}</summary><nav aria-label="Chapters on mobile">${links}</nav></details></aside>
    <div class="pages" data-page="${c.id}">
      <section class="undo"><h2>${icon('recovery')} Recovery first</h2><p>${esc(c.undo)}</p>${i?'<a href="/method/recovery">Read the recovery plan →</a>':''}</section>
      ${i<6?`<div hidden id="progress" class="ph-no-capture"><label for="meter">Checklist · this tab</label><progress id="meter" max="${c.steps.length}" value="0"></progress><output aria-live="polite"></output><button type="button" disabled>Reset</button></div>`:''}
      ${c.steps.map(([t,p],j)=>`<section class="step" id="step-${j+1}">
        <div class="step-index">${number(j)}</div>
        <div><h2>${esc(t)}</h2><p>${esc(p)}</p>${relatedStep(c,t)}</div>
        ${i<6?`<label class="tick ph-no-capture" hidden><input type="checkbox" autocomplete="off" aria-label="Mark ${esc(t)} as done">${icon('testing')}</label>`:''}
      </section>`).join('')}
      <section class="verify" id="verify"><h2>${icon('testing')} Check your setup</h2><p>${esc(c.test)}</p>${c.source?`<a href="${c.source[1]}" rel="noreferrer">${esc(c.source[0])} ↗</a>`:''}</section>
      <nav class="turn" aria-label="Previous and next chapters"><a href="/method${prev?'/'+prev.id:'#chapters'}">← ${prev?prev.short:'All chapters'}</a>
      <a class="next" href="/method${n?'/'+n.id:'#chapters'}">${n?'Next · '+n.short:'All chapters'} ${icon('arrow')}</a></nav>
    </div>
  </article>${ai(c,base+'/method/'+c.id+'.md')}${call}`;
}

export function buildMethod(){
  fs.mkdirSync(new URL('method/',root),{recursive:true});
  // Inline the brand's actual vector paths so the illustration is self-contained.
  const artwork = fs.readFileSync(new URL('./method-devices.svg',import.meta.url),'utf8');
  const shield = fs.readFileSync(new URL('shield.svg',root),'utf8');
  put('method-devices.svg',artwork.replace('<!-- shield -->',shield.slice(shield.indexOf('<defs>'),shield.indexOf('</svg>'))));
  page('method','The NoGoon Method — Block porn across your devices',overview,`
    <div class="frame duo hero method-hero">
      <div><div class="tag">Free guide · ${chapters.length} chapters</div><h1>The NoGoon <br><em>Method</em></h1>
      <p>${overview}</p>
      <div class="buttons"><a class="primary" id="begin" href="/method/recovery">Start the guide ${icon('arrow')}</a><a class="line" href="#chapters">All chapters ${icon('down')}</a></div>
      ${share('')}</div>
      <div class="diagram"><img src="/method-devices.svg" fetchpriority="high" width="640" height="440" alt="">
        <nav aria-label="Device guides">${chapters.slice(1,4).map(c=>`<a href="/method/${c.id}">${icon(c.id)}${c.short}</a>`).join('')}</nav>
      </div>
    </div></div>
    ${directory}
    <div class="story"><section class="frame duo field-note"><div><div class="tag">From the founder</div><h2>Who can turn<br> it off?</h2><a href="/about">How Nogoon started →</a></div>
    <div><p>${intro}</p><p>${limits} <a href="/method/limitations">See the limits →</a></p></div></section></div>
    ${ai(null,base+'/method.md')}${call}`,
    {'@type':'TechArticle',headline:'The NoGoon Method',description:overview,image:base+'/og-method.png',isAccessibleForFree:true,author:{'@type':'Organization',name:'Nogoon'},hasPart:chapters.map(c=>({'@type':'TechArticle',headline:c.title,url:base+'/method/'+c.id}))},true);

  const full = `# The NoGoon Method

${base}/method

${overview}

- One computer: [free Mac or Windows app](${base}/). Choose 72 hours or ongoing blocking. Both are free. [Free activation key for older apps](${base}/free).
- Across devices: follow the steps below. Start with recovery. Choose the chapters for your own devices, test the gaps and decide whether to involve someone you trust. The founder’s advanced walkthrough covers Mac and iPhone. No tested Android or advanced Windows walkthrough.

## Why I put this together

${intro}

${limits}

${chapters.map(md).join('\n')}

## Optional personal guidance

${service} [See availability](${base}/session)`;
  put('method.md',full);
  put('llms-full.txt',full);
  put('llms.txt',`# Nogoon

> The NoGoon Method. ${overview} ${limits}

- To block on one computer, use the [free desktop app](${base}/) for Mac or Windows. Choose 72 hours or ongoing blocking for free.
- For longer-term coverage across devices, start with [The NoGoon Method](${base}/method). Plan recovery, set up each device, test the gaps and decide who can change settings. The advanced walkthrough covers Mac and iPhone. There is no tested Android walkthrough.

## Free resources

- [Free activation for older apps](${base}/free)
- [The NoGoon Method](${base}/method.md)
${chapters.map(c=>'- ['+c.title+']('+base+'/method/'+c.id+'.md)').join('\n')}

## Optional personal guidance

${service}

- [1:1 setup calendar](${base}/session) — Shows times in the visitor’s time zone. The visitor chooses a time and pays through Stripe.
- [Prices](${base}/pricing)
- [Terms and refunds](${base}/terms.html#refunds)
- [Privacy](${base}/privacy.html)`);
  for (const [i,c] of chapters.entries()){
    put('method/'+c.id+'.md',`# The NoGoon Method · ${c.short}\n\n${limits}\n\n${md(c)}\n[Full guide](${base}/method.md) · [Recovery](${base}/method/recovery.md)`);
    page('method/'+c.id,c.title+' — The NoGoon Method',c.story,reader(c,i),
      {'@type':'TechArticle',headline:c.title,isAccessibleForFree:true,isPartOf:{'@type':'TechArticle',url:base+'/method'}},true);
  }
  page('free','Free Nogoon activation key','Use this free key for the ongoing block in existing Mac and Windows apps. No payment, email or account needed.',`
    <div class="frame duo hero activation"><div><div class="tag">For earlier versions · Mac + Windows</div><h1>Your free <br><em>activation key.</em></h1>
    <p>If your app asks for a key, copy this one. No email, payment or account required.</p>
    <a class="line" href="/method/recovery">Read recovery steps first →</a></div>
    <div class="panel activate"><div class="tag">${icon("trusted-person")} Free · No expiry</div><h2>Activate Nogoon</h2>${key}
    <ol><li>Return to the Nogoon app.</li><li>Select <b>Block permanently</b> if needed. Paste the key and choose <b>Activate</b>.</li><li>Review the system changes before you approve them. An administrator can reverse them.</li></ol><p>The <a href="/">latest Mac and Windows apps</a> work without a key. Choose <b>Ongoing block</b> or <b>Try for 72 hours</b> directly.</p></div></div></div>
    <div class="frame assist"><div><h2>The NoGoon Method is free too.</h2><p>Learn how to check your filter and set up separate admin access.</p></div><a class="primary" href="/method">Open the method →</a></div>`,{'@type':'WebPage',name:'Free Nogoon activation key'});
  page('session','Book a 1:1 setup session — $99 USD',service,`<div class="frame duo booking">
    <div class="pitch"><div class="tag">${icon('video')} Private video call · 60 minutes</div><h1>Set it up <br><em>with me.</em></h1>
    <p>I’m the founder of Nogoon. Bring your Mac, iPhone or home Wi-Fi questions. We’ll work through <a href="/method">The NoGoon Method</a> together, starting with what matters most to you.</p>
    <div class="rate"><strong>$99</strong><span>USD · One payment<br>The guide stays free</span></div>
    <p class="note">${icon('testing')} You make the changes on your own device.</p>
    <p class="note">${icon('testing')} Your passwords stay private.</p></div>
    <section class="panel calendar ph-no-capture" id="calendar" aria-label="Book a setup session">
    <h2 tabindex="-1" id="heading">Choose a time</h2><p id="zone"></p>
    <p role="status" id="status">Loading available times…</p>
    <div id="schedule" hidden><div class="weeks"><button id="prev" type="button" aria-label="Previous week">←</button><strong id="month"></strong><button id="next" type="button" aria-label="Next week">→</button></div>
    <div id="days" role="group" aria-label="Date"></div>
    <div id="periods" role="group" aria-label="Time of day"></div><div id="times" role="group" aria-label="Available start times"></div>
    <p id="summary" aria-live="polite">Select a start time.</p><button id="pay" class="primary" type="button" disabled>Continue to Stripe · $99 →</button>
    <p class="fine">Held for up to 10 minutes during checkout. Your call is booked once payment is confirmed.</p></div>
    <div id="result"></div><noscript>Enable JavaScript to see the calendar, or contact support.</noscript>
    <div class="fine">Questions? ${support}</div></section></div></div>
    <section class="frame details"><div><div class="tag">Before the call</div><h2>What to expect.</h2><a href="/method">Explore the free guide →</a></div><div>
    <h3>What can we do in one hour?</h3><p>Choose your priority, plan recovery, set up a first layer and check it together. A complete supervised iPhone setup may take more than one session. Finish at your pace with the free instructions.</p>
    <h3>How do I join?</h3><p>Use your private Jitsi link on the confirmation page or in the calendar invitation sent to your checkout email. Join from another device if you plan to restart your computer.</p>
    <h3>Need to change your time?</h3><p>Contact ${support} for help rescheduling or requesting a refund. <a href="/terms.html#refunds">Read the terms</a>.</p>
    <h3>Can I do this for free?</h3><p>Yes. Both the <a href="/">desktop app</a> and <a href="/method">every chapter</a> are free. The call adds personal guidance only.</p></div></section>`,info);
}
