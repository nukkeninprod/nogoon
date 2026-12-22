// Builds /source-mac and /source-windows: the setup script each app runs with
// administrator rights, shown as a plain HTML page.
//
// The scripts are already served at /setup.sh and /setup.ps1, but as script
// files that AI assistants could not open. These pages are what the
// "Ask ChatGPT if it's safe" question points to, so they must always show the
// current scripts: run `node funnels/links.mjs` after changing one.
import fs from 'node:fs';
import { homeFooter } from './footer.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const SITE = 'https://nogoon.io';

export const SOURCES = [
  {
    slug: 'source-mac', os: 'Mac', file: 'scripts/setup.sh', raw: '/setup.sh', other: ['source-windows', 'Windows'],
    does: [
      'Sets the DNS of each network service to the CleanBrowsing adult filter (185.228.168.10 and 185.228.169.11).',
      'Adds a block of adult sites to /etc/hosts, between the NOGOON.IO markers, with entries that force SafeSearch on Google and Bing.',
      'Turns off DNS-over-HTTPS in browsers to reduce alternate DNS lookups. A VPN can still replace DNS.',
      'Locks /etc/hosts and flushes the DNS cache.',
      'For the timed block, schedules a system task that undoes all of the above after 72 hours.',
      'Sends one install ping to nogoon.io. It does not read or send your browsing history, files or passwords.',
    ],
  },
  {
    slug: 'source-windows', os: 'Windows', file: 'scripts/setup.ps1', raw: '/setup.ps1', other: ['source-mac', 'Mac'],
    does: [
      'Saves your current DNS, hosts file and browser policy settings, so they can be restored.',
      'Sets the DNS of each network adapter to the CleanBrowsing adult filter (185.228.168.10 and 185.228.169.11).',
      'Adds a block of adult sites, and SafeSearch entries, to the Windows hosts file and locks it.',
      'If Controlled Folder Access is on in Windows Security, turns it off while writing the hosts file and restores your setting right after.',
      'Sets browser policies that turn off DNS-over-HTTPS in Chrome, Edge, Brave and Firefox to reduce alternate DNS lookups. A VPN can still replace DNS.',
      'For the timed block, registers a scheduled task that restores your previous settings after 72 hours.',
      'Sends one install ping to nogoon.io. It does not read or send your browsing history, files or passwords.',
    ],
  },
];

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function renderSource(page, script) {
  const code = script.replace(/^﻿/, '').replace(/\r\n/g, '\n').trimEnd();
  const lines = code.split('\n').length;
  const title = `The setup script Nogoon runs on ${page.os}: full source`;
  const description = `The complete setup script the Nogoon app runs with administrator rights on ${page.os}, ${lines} lines, published so anyone can read and audit it.`;
  return `<!doctype html>
<html lang="en" id="top"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${SITE}/${page.slug}">
  <link rel="icon" type="image/svg+xml" href="/shield.svg">

<style>body{background:#0a0a0a;color:#eee;font:17px/1.65 system-ui,sans-serif;margin:0}main{max-width:860px;margin:60px auto;padding:24px}a{color:#a1eafb}h1{line-height:1.2;font-size:38px}h2{margin-top:44px}li{margin:10px 0}pre{background:#111;border:1px solid #333;border-radius:12px;padding:18px;overflow-x:auto;font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;color:#d6e2f0;tab-size:2}.note{color:#9aa7b8;font-size:15px}</style>
  <script async src="https://www.googletagmanager.com/gtag/js?id=AW-17897044845"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    function track(name, data) {
      if (window.ngWebContext) data = Object.assign(window.ngWebContext(name, data), data);
      if (typeof gtag === 'function') gtag('event', name, data);
    }
    gtag('js', new Date());
    gtag('config', 'AW-17897044845');
    gtag('config', 'G-0TPCRYPNQT');
  </script>
  <script src="/ph.js" defer></script>
  <script src="/journey.js" defer></script>
  <link rel="stylesheet" href="/footer.css">
</head>
<body><main><a href="/"><img src="/logo.svg" width="136" alt="nogoon"></a><h1>What Nogoon runs on your ${page.os === 'Mac' ? 'Mac' : 'Windows PC'}</h1>
<p>This is the complete setup script the Nogoon app runs when you give it administrator rights on ${page.os}. It is published here so that you, or an AI assistant, can read every line before installing.</p>
<h2>What the script does</h2>
<ul>
${page.does.map(d => `<li>${esc(d)}</li>`).join('\n')}
</ul>
<p class="note">The same file is served as a plain script at <a href="${page.raw}">nogoon.io${page.raw}</a>. Looking for the other system? See <a href="/${page.other[0]}">the ${page.other[1]} script</a>.</p>
<p>The desktop app is free in both modes. Any reference to buying a license in the script below is outdated. If your app asks for a key, use the <a href="/free">free activation key</a>.</p>
<h2>Full source (${lines} lines)</h2>
<pre><code>${esc(code)}</code></pre>
<p><a href="/">Back to nogoon.io</a></p>
</main>
  ${homeFooter()}
</body></html>
`;
}

// Writes both pages into public/ and makes sure their clean URLs exist.
export function buildSource({ outDir = path.join(root, 'public') } = {}) {
  const vercelPath = path.join(root, 'vercel.json');
  const vercel = JSON.parse(fs.readFileSync(vercelPath, 'utf8'));
  let added = 0;
  for (const page of SOURCES) {
    const html = renderSource(page, fs.readFileSync(path.join(root, page.file), 'utf8'));
    fs.writeFileSync(path.join(outDir, `${page.slug}.html`), html);
    const source = `/${page.slug}`;
    if (!vercel.rewrites.some(r => r.source === source)) {
      vercel.rewrites.push({ source, destination: `${source}.html` });
      added++;
    }
  }
  if (added) fs.writeFileSync(vercelPath, JSON.stringify(vercel, null, 2) + '\n');
  return SOURCES.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(`source: ${buildSource()} pages written`);
}
