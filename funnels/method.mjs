import fs from 'node:fs';
import { homeFooter } from './footer.mjs';
import { intro, limits, service, chapters } from './method-content.mjs';
import { FREE_KEY } from '../lib/free.js';

const root = new URL('../public/', import.meta.url);
const base = 'https://nogoon.io';
const put = (file, content) => fs.writeFileSync(new URL(file, root), content.trim().replace(/ +$/gm, '') + '\n');
const esc = s => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const nav = `<header class="mast frame"><a href="/" aria-label="Nogoon home"><img src="/logo.svg" width="130" height="29" alt="Nogoon"></a><nav aria-label="Main navigation"><a href="/method">The method</a><a href="/pricing">Pricing</a><a class="call" href="/session">1:1 setup <span>↗</span></a></nav></header>`;
const support = '<a href="mailto:support@nogoon.io">support@nogoon.io</a>';
const cross = '<div class="spark" aria-hidden="true"></div>';
const offer = { '@type':'Offer',price:'99.00',priceCurrency:'USD',url:base+'/session' };
const info = { '@type':'Service', name:'Nogoon 1:1 setup session',description:service,provider:{'@type':'Organization',name:'Nogoon'},offers:offer };
const key = `<div class="key"><code>${FREE_KEY}</code><button type="button" data-copy="${FREE_KEY}">Copy key</button></div>`;
const prompt = (chapter, url) => `Read ${url}. Help me follow ${chapter ? 'the '+chapter.short+' chapter of ' : ''}the free Nogoon method on a device I own. Ask about my device and OS first. Explain the limits, how to recover and what to test. Guide me one reversible step at a time. Never ask for secrets or take control. Stop before any erasure, account change or lock. If you cannot read the page, ask me to paste the guide.`;
const ai = (chapter, url) => `<section class="ai" id="ai" data-section="ai">
  <div class="frame duo"><div><div class="tag">Follow along with AI</div><h2>One step at a time.</h2><p>Copy this prompt into ChatGPT, Claude, Gemini or Codex. Your assistant can explain the settings. You decide what to change.</p><a class="line" href="${url.slice(base.length)}">Open the plain text guide ↗</a></div>
  <div class="prompt"><p>${esc(prompt(chapter,url))}</p><button class="primary" data-copy="prompt">Copy prompt</button><div class="providers"><a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT ↗</a><a href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude ↗</a><a href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Gemini ↗</a></div></div></div></section>`;
function page(path, title, description, body, schema, markdown) {
  const session = path === 'session';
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
  <meta property="og:image" content="${base}/og-image.png">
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
  <main><div class="sky">${nav}${body}</main>
  ${homeFooter()}

</body></html>`);
}
function md(c) {
  return `## ${c.title}

${base}/method/${c.id}

${c.story}

**Recovery first.** ${c.undo}

${c.steps.map(([name, text],i) => (i+1)+'. **'+name+'.** '+text).join('\n\n')}

**Check.** ${c.test}
${c.source ? '\nReference · ['+c.source[0]+']('+c.source[1]+')\n':''}`;
}
const call = `<aside class="frame assist"><div><div class="tag">Optional · 60 minutes · $99 USD</div><h2>Prefer a hand?</h2><p>Work through the same free steps on a video call with the founder. You keep control of your device and your passwords.</p></div><a class="primary" href="/session">See available times <span>→</span></a></aside>`;
const directory = `<section id="chapters" class="frame chapters"><div class="tag">The complete guide · Free</div><h2>Choose where to start.</h2><div class="list">${chapters.map((c,i)=>`<a href="/method/${c.id}"><small>0${i+1}</small><div><b>${c.short}</b><span>${c.title}</span></div><i>→</i></a>`).join('')}</div></section>`;
export function buildMethod(){
  fs.mkdirSync(new URL('method/',root),{recursive:true});
  page('method','The Nogoon method for Mac and iPhone','A free, reversible starting point for filtering adult sites. Read what the founder tried, what failed and how to recover access.',`
    <div class="frame duo hero">
    <div><div class="tag">Free field guide · Mac &amp; iPhone</div><h1>The Nogoon<br><em>method.</em></h1>
    <p>${intro}</p><div class="buttons"><a class="primary" href="#chapters">Read the guide ↓</a><a class="line" href="#ai">Use with AI ↗</a></div></div>
    <div class="diagram">${cross}<img src="/shield.svg" width="124" height="135" alt="">
    <a href="/method/mac"><small>01</small>Filter adult sites <span>↗</span></a>
    <a href="/method/testing"><small>02</small>Test the gaps <span>↗</span></a>
    <a href="/method/trusted-person"><small>03</small>Separate admin access <span>↗</span></a></div>
    </div></div>
    <div class="limit"><p class="frame"><strong>Before you start.</strong> ${limits} <a href="/method/recovery">Plan recovery →</a></p></div>
    ${directory}${ai(null,base+'/method.md')}${call}`,
    {'@type':'TechArticle',headline:'The Nogoon method',isAccessibleForFree:true,author:{'@type':'Organization',name:'Nogoon'},hasPart:chapters.map(c=>({'@type':'TechArticle',headline:c.title,url:base+'/method/'+c.id}))},true);

  const full = `# The Nogoon method

${base}/method

${intro}

${limits}

${service} [See availability](${base}/session)

The desktop app is available on [Nogoon](${base}/). Older app builds may ask for a license. Use the [free activation key](${base}/free). Windows has the app. The founder’s advanced setup covers Mac and iPhone. No tested Android walkthrough.

${chapters.map(md).join('\n')}`;
  put('method.md',full);
  put('llms-full.txt',full);
  put('llms.txt',`# Nogoon

> Free Mac and Windows adult-site blocker and a free personal setup guide. ${limits}

## Free resources

- [Free desktop app](${base}/)
- [Free activation for older apps](${base}/free)
- [The Nogoon method](${base}/method.md)
${chapters.map(c=>'- ['+c.title+']('+base+'/method/'+c.id+'.md)').join('\n')}

## Optional personal guidance

${service}

- [1:1 setup calendar](${base}/session) — Shows times in the visitor’s time zone. The visitor chooses a time and pays through Stripe.
- [Prices](${base}/pricing)
- [Terms and refunds](${base}/terms.html#refunds)
- [Privacy](${base}/privacy.html)`);
  for (const [i,c] of chapters.entries()){
    const n = chapters[i+1];
    put('method/'+c.id+'.md',`# The Nogoon method · ${c.short}\n\n${limits}\n\n${md(c)}\n[Full guide](${base}/method.md) · [Recovery](${base}/method/recovery.md)`);
    page('method/'+c.id,c.title+' — The Nogoon method',c.story,`
      <div class="frame chapter-head"><a href="/method#chapters">← The Nogoon method</a>
      <div class="tag">0${i+1} / 0${chapters.length} · ${c.group}</div><h1>${esc(c.title)}<em>.</em></h1><p>${esc(c.story)}</p></div></div>
      <article class="frame reading"><aside><nav aria-label="Chapters">${chapters.map((l,j)=>`<a href="/method/${l.id}"${l===c?' aria-current="page"':''}>0${j+1} &nbsp; ${l.short}</a>`).join('')}<a href="#ai">Use with AI ↗</a></nav></aside>
      <div><section class="undo"><h2>Recovery first</h2><p>${esc(c.undo)}</p>${i?'<a href="/method/recovery">Read the recovery plan →</a>':''}</section>
      ${c.steps.map(([t,p],j)=>`<section class="step"><small>0${j+1}</small><div><h2>${esc(t)}</h2><p>${esc(p)}</p></div></section>`).join('')}
      <section class="verify"><h2>Check your setup</h2><p>${esc(c.test)}</p>${c.source?`<a href="${c.source[1]}" rel="noreferrer">${esc(c.source[0])} ↗</a>`:''}</section>
      <a class="next" href="/method${n?'/'+n.id:'#chapters'}">${n?'Next · '+n.short:'Back to all chapters'} →</a></div></article>${ai(c,base+'/method/'+c.id+'.md')}${call}`,
      {'@type':'TechArticle',headline:c.title,isAccessibleForFree:true,isPartOf:{'@type':'TechArticle',url:base+'/method'}},true);
  }
  page('free','Free Nogoon activation key','Use this free key for the ongoing block in existing Mac and Windows apps. No payment, email or account needed.',`
    <div class="frame duo hero"><div><div class="tag">Mac + Windows · $0</div><h1>Your free<br><em>activation key.</em></h1>
    <p>Older versions may still ask for a key. Both options are free. The current app works without a key.</p>
    <a class="line" href="/method/recovery">Read recovery steps first →</a></div>
    <div class="panel"><div class="tag">Free · No expiry</div><h2>Activate Nogoon</h2>${key}
    <ol><li>Return to the Nogoon app.</li><li>For ongoing blocking, select <b>Block permanently</b> in the older interface. Paste the key and choose <b>Activate</b>.</li><li>Review the system changes before you approve them. An administrator can reverse them.</li></ol><p>In the <a href="/">latest app</a>, choose <b>Ongoing block</b> or <b>Try for 72 hours</b> directly.</p></div></div></div>
    <div class="frame assist"><div><h2>The full method is free too.</h2><p>Learn how to check your filter and set up separate admin access.</p></div><a class="primary" href="/method">Open the method →</a></div>`,{'@type':'WebPage',name:'Free Nogoon activation key'});
  page('session','Book a 1:1 setup session — $99 USD',service,`<div class="frame duo booking">
    <div class="pitch"><div class="tag">Personal setup · Video call</div><h1>Set it up <br><em>with me.</em></h1>
    <p>I’m the founder of Nogoon. I worked through the entire setup on my own Mac and iPhone with ChatGPT Codex and Claude Code. I’ll guide you through the same <a href="/method">free method</a>, live.</p>
    <div class="rate"><strong>$99</strong><span>USD · One payment<br>60 minutes · 1:1</span></div>
    <p class="note">You make every change. I never take remote control or ask for passwords. Technical guidance only.</p></div>
    <section class="panel calendar ph-no-capture" id="calendar" aria-label="Book a setup session">
    <h2 tabindex="-1" id="heading">Choose a time</h2><p id="zone"></p>
    <div id="schedule" hidden><div class="weeks"><button id="prev" type="button" aria-label="Previous week">←</button><strong id="month"></strong><button id="next" type="button" aria-label="Next week">→</button></div>
    <div id="days" role="group" aria-label="Date"></div><div id="times" role="group" aria-label="Available start times"></div>
    <p id="summary" aria-live="polite">Select a start time.</p><button id="pay" class="primary" type="button" disabled>Continue to Stripe · $99 →</button>
    <p class="fine">Held for up to 10 minutes during checkout. Your call is booked once payment is confirmed.</p></div>
    <p role="status" id="status">Loading available times…</p>
    <div id="result"></div><noscript>Enable JavaScript to see the calendar, or contact support.</noscript>
    <div class="fine">Questions? ${support}</div></section></div></div>
    <section class="frame details"><div><div class="tag">Before the call</div><h2>Bring your device.</h2></div><div>
    <h3>What will we do?</h3><p>Choose your priority, plan recovery, set up a first layer and check it together. A complete supervised iPhone setup may take more than one session. Finish at your pace with the free instructions.</p>
    <h3>How do I join?</h3><p>Use your private Jitsi link on the confirmation page or in the calendar invitation sent to your checkout email. Join from another device if you plan to restart your computer.</p>
    <h3>Need to change your time?</h3><p>Contact ${support} for help rescheduling or requesting a refund. <a href="/terms.html#refunds">Read the terms</a>.</p>
    <h3>Can I do this for free?</h3><p>Yes. Both the <a href="/">desktop app</a> and <a href="/method">every chapter</a> are free. The call adds personal guidance only.</p></div></section>`,info);
}
