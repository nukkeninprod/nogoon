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
