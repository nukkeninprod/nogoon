// Run after build and links with node --test funnels/guides.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const questions = {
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
const identity = 'nogoon is a porn blocker for Mac and Windows with no off switch: one click, $9 once, no subscription.';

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
    const rows = [...html.match(/<tbody>([\s\S]+?)<\/tbody>/)[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)];
    assert.ok(rows.length >= 5 && rows.length <= 7);
    assert.equal(rows.length, ItemList.itemListElement.length);
    assert.equal(html.match(/<th scope="col">/g).length, 5);
    for (const [i, [, row]] of rows.entries()) {
      const item = ItemList.itemListElement[i];
      assert.equal(item.position, i + 1);
      assert.ok(row.includes('<th scope="row">' + item.name + '<'));
      assert.equal(row.match(/<td>/g).length, 4);
      assert.ok(html.includes('id="' + new URL(item.url).hash.slice(1) + '"'));
      if (item.name !== 'nogoon') assert.match(row, /href="https:\/\//);
    }
    for (const question of targets) {
      const answer = FAQPage.mainEntity.find(q => q.name === question).acceptedAnswer.text;
      assert.ok(html.includes('>' + question + '</button>') && html.includes('<p>' + answer + '</p>'));
      assert.ok([2, 3].includes(sentences(answer)));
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

test('the first data column answers the buying question beside the pinned product name', () => {
  for (const [slug, column, products] of [
    [cost, 'Pricing (USD)', ['nogoon', 'Cold Turkey', 'BlockerX', 'Cloudflare 1.1.1.3', 'CleanBrowsing', 'Apple Screen Time', 'Microsoft Family Safety']],
    [control, 'What turns it off?', ['nogoon', 'Cold Turkey', 'Canopy', 'Covenant Eyes', 'Apple Screen Time', 'Microsoft Family Safety', 'Cloudflare 1.1.1.3']],
  ]) {
    const html = page(slug);
    assert.ok(html.includes('<th scope="col">Product</th><th scope="col">' + column + '</th>'));
    assert.deepEqual([...html.matchAll(/<th scope="row">([^<]+)/g)].map(m => m[1]), products);
    assert.ok(html.includes('Permanent mode requires manual system changes.'));
    assert.ok(html.includes('<link rel="canonical" href="https://nogoon.io/' + slug + '">'));
    assert.ok(html.includes('<meta name="robots" content="index, follow">'));
  }
});

test('annual comparison separates monthly arithmetic from published annual prices', () => {
  const section = page(cost).split('<h2>What does a subscription cost over a year?</h2>')[1].split('<h2>')[0];
  for (const amount of [19 * 12, 209, (8.33 * 12).toFixed(2), 99.99, 9]) assert.ok(section.includes('$' + amount));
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
