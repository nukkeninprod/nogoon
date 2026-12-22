// Run after build and links with node --test funnels/guides.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';

const questions = {
  'block-porn-on-firefox': [
    'What is the best porn blocker for Firefox?',
    'How do I block porn on Firefox?',
    'Do Firefox add-ons work in private windows?',
    'Does a DNS filter work in Firefox?',
    'Is there a free porn blocker for Firefox?',
  ],
  'block-porn-on-chrome': [
    'What is the best porn blocker for Chrome?',
    'How do I block porn on Chrome?',
    'Do Chrome extensions work in Incognito?',
    'Does Use secure DNS block adult sites?',
    'Can I block adult websites in Chrome for free?',
  ],
  'block-porn-on-safari': [
    'How do I block porn on Safari on a Mac?',
    'Do Safari extensions work in Private Browsing?',
    'Is there a free porn blocker for Safari?',
    'Can another person hold my Screen Time code?',
    'Does nogoon install a Safari extension?',
  ],
  'block-porn-from-yourself': [
    'How do I block porn from myself?',
    'How do I block porn so I can\'t unblock it?',
    'Do I need to give a password to someone?',
    'Can I block porn on my own computer without an accountability partner?',
  ],

  'porn-blocker-dns': [
    'What is the cheapest way to block all porn sites on my laptop?',
    'What is the best DNS to block porn?',
    'Is Cloudflare 1.1.1.3 free?',
    'Can a DNS filter be bypassed?',
  ],
  'best-porn-blocker': [
    'What is the best porn blocker?',
    "Is there a porn blocker that I can't turn off or bypass myself?",
  ],
  'porn-blocker-for-windows': ['What is the best porn blocker for PC?'],
  'porn-blocker-for-mac': ['What is the best porn blocker for Mac?'],
  'free-porn-blocker': [
    'What is the best porn blocker without a subscription?',
    'What is the cheapest way to block all porn sites on my laptop?',
  ],
  'blockerx-alternative': ['What are the best alternatives to BlockerX?'],
  'covenant-eyes-alternative': ['What are the best alternatives to Covenant Eyes?'],
  'porn-blocker-without-subscription': [
    'What is the best porn blocker without a subscription?',
    'Is there a porn blocker with a one-time payment?',
    'Is there a lifetime porn blocker?',
    'Are free porn blockers enough?',
  ],
  'porn-blocker-you-cant-turn-off': [
    "Is there a porn blocker that I can't turn off or bypass myself?",
    "Is there a porn blocker I can't uninstall?",
    'What is the hardest porn blocker to bypass?',
    'Can I block porn from myself without an accountability partner?',
  ],
};
const sentences = s => s.match(/[.!?](?=\s|$)/g)?.length || 0;
const identity = 'Nogoon is a free porn blocker for Mac and Windows. Timed and ongoing filtering are both included.';

for (const [slug, targets] of Object.entries(questions)) {
  test(slug + ' compares the same products and answers in HTML and JSON-LD', () => {
    const html = readFileSync(new URL('../public/' + slug + '.html', import.meta.url), 'utf8');
    const url = 'https://nogoon.io/' + slug;
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1]));
    const { Article, ItemList, FAQPage, BreadcrumbList } = Object.fromEntries(schemas.map(x => [x['@type'], x]));
    assert.equal(Article.mainEntityOfPage, url);
    assert.ok(Article.author.name && Article.publisher.name && Article.datePublished <= Article.dateModified);
    assert.equal(BreadcrumbList.itemListElement.at(-1).item, url);
    assert.ok(html.includes('<time datetime="' + Article.dateModified + '">Reviewed December 2026</time>'));
    assert.equal(sentences(html.match(/<\/h1>\s*<p class="subtitle">([^<]+)<\/p>/)[1].trim()), 2);
    assert.ok(html.includes(identity) && html.includes('not affiliated'));
    const tables = [...html.matchAll(/<table\b[\s\S]*?<\/table>/g)].map(m => m[0]);
    assert.equal(tables.length, slug === 'porn-blocker-dns' ? 2 : 1);
    // For DNS the ItemList describes the methods, after the address reference.
    const comparison = tables.at(-1);
    const rows = [...comparison.match(/<tbody>([\s\S]+?)<\/tbody>/)[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)];
    if (slug === 'block-porn-from-yourself') assert.equal(rows.length, 9);
    else assert.ok(rows.length >= 5 && rows.length <= 7);
    assert.equal(rows.length, ItemList.itemListElement.length);
    assert.equal(comparison.match(/<th scope="col">/g).length, 5);
    for (const [i, [, row]] of rows.entries()) {
      const item = ItemList.itemListElement[i];
      assert.equal(item.position, i + 1);
      assert.ok(row.replaceAll('&amp;', '&').includes('<th scope="row">' + item.name + '<'));
      assert.equal(row.match(/<td>/g).length, 4);
      assert.ok(html.includes('id="' + new URL(item.url).hash.slice(1) + '"'));
      if (item.name !== 'nogoon') assert.match(row, /href="https:\/\//);
    }
    for (const question of targets) {
      const answer = FAQPage.mainEntity.find(q => q.name === question).acceptedAnswer.text;
      const visible = html.replaceAll('&amp;', '&');
      assert.ok(visible.includes('>' + question + '</button>') && visible.includes('<p>' + answer + '</p>'));
      if (question === 'Can a DNS filter be bypassed?') {
        assert.match(answer, /^Yes\. .*VPN.*DNS service/);
      } else assert.ok([2, 3].includes(sentences(answer)));
    }
    if (slug === 'free-porn-blocker') {
      assert.deepEqual(ItemList.itemListElement.map(i => i.name),
        ['Cloudflare 1.1.1.3', 'CleanBrowsing', 'Apple Screen Time', 'Microsoft Family Safety', 'nogoon']);
    }
  });
}

const cost = 'porn-blocker-without-subscription';
const control = 'porn-blocker-you-cant-turn-off';
const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const page = slug => read('public/' + slug + '.html');

test('Mac downloads share one versioned installer and both free modes match the app', () => {
  const links = new Set();
  for (const file of readdirSync(new URL('../public/', import.meta.url)).filter(name => name.endsWith('.html'))) {
    for (const [, url] of read('public/' + file).matchAll(/href="([^"]+\.dmg)"/g)) links.add(url);
  }
  assert.equal(links.size, 1);
  const [url] = links;
  assert.match(url, /^https:\/\/github\.com\/nukkeninprod\/nogoon\/releases\/download\/v(\d+\.\d+\.\d+)\/Nogoon-\1-universal\.dmg$/);
  for (const slug of ['index', 'about', 'pricing', 'porn-blocker-for-mac']) assert.ok(page(slug).includes(url), slug);
  for (const html of [page('pricing'), page('free'), read('wizard/src/renderer/index.html')]) {
    assert.ok(html.includes('Try for 72 hours'));
    assert.ok(html.includes('Ongoing block'));
  }
  assert.match(page('free'), /latest Mac and Windows apps<\/a> work without a key/);
});

test('the first data column answers the buying question beside the pinned product name', () => {
  for (const [slug, column, products] of [
    [cost, 'Pricing (USD)', ['nogoon', 'Cold Turkey', 'BlockerX', 'Cloudflare 1.1.1.3', 'CleanBrowsing', 'Apple Screen Time', 'Microsoft Family Safety']],
    [control, 'What turns it off?', ['nogoon', 'Cold Turkey', 'Canopy', 'Covenant Eyes', 'Apple Screen Time', 'Microsoft Family Safety', 'Cloudflare 1.1.1.3']],
  ]) {
    const html = page(slug);
    assert.ok(html.includes('<th scope="col">Product</th><th scope="col">' + column + '</th>'));
    assert.deepEqual([...html.matchAll(/<th scope="row">([^<]+)/g)].map(m => m[1]), products);
    assert.ok(html.includes('Ongoing mode requires manual system changes to reverse.'));
    assert.ok(html.includes('<link rel="canonical" href="https://nogoon.io/' + slug + '">'));
    assert.ok(html.includes('<meta name="robots" content="index, follow">'));
  }
});

test('comparison distinguishes subscription providers from the optional session', () => {
  const section = page(cost).split('<h2>What does a subscription add?</h2>')[1].split('<h2>')[0];
  assert.match(section, /software are free, including the ongoing block/);
  assert.match(section, /\$99 one-on-one video call/);
  assert.doesNotMatch(section, /\$9\b/);
  for (const host of ['www.covenanteyes.com', 'canopy.us', 'support.canopy.us']) {
    assert.ok(section.includes('href="https://' + host + '/'));
  }
});

test('the two decision guides are linked in related sections, the directory, rewrites and sitemap', () => {
  const directory = page('index').match(/<nav class="footer-dir"[\s\S]*?<\/nav>/)[0];
  const { rewrites } = JSON.parse(read('vercel.json'));
  for (const [slug, other] of [[cost, control], [control, cost]]) {
    const href = 'href="/' + slug + '"';
    for (const from of ['best-porn-blocker', 'free-porn-blocker', 'block-porn-from-yourself', 'porn-blocker', 'remove-porn-forever', other]) {
      const related = page(from).match(/<div class="fn-related">([\s\S]*?)<\/div>/)[1];
      assert.ok(related.includes(href), from + ' → ' + slug);
    }
    assert.ok(directory.includes(href));
    assert.ok(read('public/sitemap.xml').includes('<loc>https://nogoon.io/' + slug + '</loc>'));
    assert.deepEqual(rewrites.filter(r => r.source === '/' + slug).map(r => r.destination), ['/' + slug + '.html']);
  }
});

test('DNS address pairs stay together and the three operating systems have separate steps', () => {
  const html = page('porn-blocker-dns');
  const tables = [...html.matchAll(/<table\b[\s\S]*?<\/table>/g)].map(m => m[0]);
  assert.deepEqual(tables.map(t => [...t.matchAll(/<th scope="col">([^<]+)</g)].map(m => m[1])), [
    ['Service', 'IPv4', 'IPv6', 'What it blocks', 'Cost'],
    ['Method', 'Cost', 'Setup time', 'What it covers', 'What undoes it'],
  ]);
  const rows = [...tables[0].matchAll(/<th scope="row">([^<]+)[\s\S]*?<\/tr>/g)];
  assert.deepEqual(rows.map(([row, name]) => [name, ...[...row.matchAll(/<code>([^<]+)<\/code>/g)].map(m => m[1])]), [
    ['Cloudflare for Families', '1.1.1.3', '1.0.0.3', '2606:4700:4700::1113', '2606:4700:4700::1003'],
    ['CleanBrowsing Adult Filter', '185.228.168.10', '185.228.169.11', '2a0d:2a00:1::1', '2a0d:2a00:2::1'],
    ['OpenDNS FamilyShield', '208.67.222.123', '208.67.220.123', '2620:119:35::123', '2620:119:53::123'],
  ]);
  for (const os of ['Windows 11', 'Windows 10', 'macOS']) {
    const section = html.split('<h2>Set up DNS on ' + os + '</h2>')[1].split('<h2>')[0];
    assert.match(section, /<ol>[\s\S]+IPv4[\s\S]+IPv6[\s\S]+<\/ol>/);
    assert.ok(section.includes('https://developers.cloudflare.com/1.1.1.1/setup/'));
  }
  assert.ok(tables[1].includes('$19 × 12 = $228 or $209 annually'));
});

const browsers = ['block-porn-on-firefox', 'block-porn-on-chrome', 'block-porn-on-safari'];
const self = 'block-porn-from-yourself';
const forever = 'blog/how-to-block-porn-forever';
const body = slug => page(slug).split('</head>')[1].split('<footer')[0];

test('the setup guides keep the offer before a five-column table and link each row to sourced steps', () => {
  for (const slug of [...browsers, self]) {
    const html = body(slug);
    const hero = html.split('<main>')[0];
    assert.match(hero, /class="cta download-btn".*download_click.*hero/);
    assert.ok(hero.includes('Free app and complete setup guide.'));
    assert.equal(html.match(/track\('download_click'/g).length, 3);
    assert.deepEqual([...html.matchAll(/<th scope="col">([^<]+)<\/th>/g)].map(m => m[1]),
      ['Option', 'Cost', 'Setup time', 'What it covers', 'What undoes it']);
    const rows = [...html.matchAll(/<tr id="([^"]+)"[\s\S]*?<\/tr>/g)];
    assert.equal(rows.length, slug === self ? 9 : 6);
    const targets = new Set();
    for (const [row] of rows) {
      const id = row.match(/href="#(choice-\d+)"/)[1];
      targets.add(id);
      const section = html.split('id="' + id + '">')[1].split('class="guide-chapter"')[0];
      assert.match(section, /<h2>.+<\/h2>[\s\S]+?<ol>[\s\S]+?<\/ol>\s*<div class="guide-links"><a href="(?:https:\/\/|\/source-|\/porn-blocker-dns)/);
    }
    assert.equal(targets.size, rows.length);
    assert.ok(html.includes('Ongoing mode requires manual system changes to reverse.'));
    assert.doesNotMatch(html, /terminal knowledge|two clicks|press Remove|locked at the system level|every blocker has an off button/i);
  }
});

test('the five steps precede nine options in order of who controls them', () => {
  const html = body(self);
  assert.deepEqual([...html.matchAll(/<tr id="([^"]+)"/g)].map(m => m[1]),
    ['safesearch', 'dns', 'hosts', 'nogoon', 'standard', 'screen-time', 'family-safety', 'cold-turkey', 'covenant-eyes']);
  const steps = [...html.split('<ol>')[1].split('</ol>')[0].matchAll(/<li>(.*?)<\/li>/g)].map(m => m[1]);
  assert.equal(steps.length, 5);
  [/system filter/, /no pause/, /standard account/, /organizer/, /exception/].forEach((re, i) => assert.match(steps[i], re));
});

test('browser guides distinguish policies and link to current extension listings', () => {
  const [ff, chrome, safari] = browsers.map(body);
  assert.match(ff, /On Windows,.*DNSOverHTTPS.*Enabled = 0.*Locked = 1/);
  assert.match(ff, /On Mac, the setup script writes the same Firefox policy/);
  assert.match(ff, /Nogoon 0\.2\.2 for Mac includes the Firefox policy/);
  assert.match(ff, /mozilla\.cloudflare-dns\.com/);
  assert.match(chrome, /On Mac,.*DnsOverHttpsMode = off.*On Windows,.*DnsOverHttpsMode = off/);
  assert.match(safari, /macOS 27[\s\S]*Limit Adult Websites[\s\S]*Tahoe 26[\s\S]*Limit Adult Websites/);
  for (const [html, store, count] of [[ff, 'addons.mozilla.org', 2], [chrome, 'chromewebstore.google.com', 2], [safari, 'apps.apple.com', 1]]) {
    assert.equal(html.split('</table>')[0].split('href="https://' + store + '/').length - 1, count);
    assert.equal(html.match(/updated [A-Z][a-z]+ \d+, 20\d\d/g).length, count);
  }
});

test('browser, device and solo setup links work outside the footer', () => {
  for (const from of browsers) {
    for (const to of [...browsers, 'porn-blocker-dns', control, 'free-porn-blocker', 'blog/how-to-block-porn-on-mac-permanently']) {
      if (from !== to) assert.ok(body(from).includes('href="/' + to + '"'), from + ' → ' + to);
    }
    if (from !== 'block-porn-on-safari') assert.ok(body(from).includes('href="/blog/how-to-block-porn-on-windows-11"'));
    for (const device of ['porn-blocker-for-mac', 'porn-blocker-for-windows']) {
      assert.ok(body(device).includes('href="/' + from + '"'), device + ' → ' + from);
    }
  }
  for (const to of [control, forever, cost]) assert.ok(body(self).includes('href="/' + to + '"'));
  for (const from of [control, forever]) assert.ok(body(from).includes('href="/' + self + '"'));
});
