import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const addedQuestions = {
  'blog/how-to-block-porn-on-windows-11': [
    'How do I block porn on my PC?',
    'How do I block adult websites on my computer?',
  ],
  'blog/how-to-block-porn-forever': ['How do I block pornography on my computer?'],
  'blog/how-to-block-porn-on-mac-permanently': ['How do I block adult websites on a Mac?'],
};
const pages = [
  ['blog/how-to-block-porn-on-mac-permanently', 'How do I block porn on a Mac?', '2026-05-11', 4],
  ['blog/how-to-block-porn-on-windows-11', 'How do I block porn on Windows?', '2026-05-11', 5],
  ['blog/how-to-block-porn-forever', 'How can I permanently block porn on my computer?', '2026-03-02', 7],
];
const dns = 'porn-blocker-dns';
const index = read('public/blog/index.html');
const sitemap = read('public/sitemap.xml');
const unescape = s => s.replaceAll('&amp;', '&');
const guideSlugs = [...pages.map(([slug]) => slug), dns];

for (const [slug, question, published, methods] of pages) {
  test(slug + ' has sourced steps, a method comparison and matching article metadata', () => {
    const html = read('public/' + slug + '.html');
    const article = html.match(/<article>([\s\S]*?)<\/article>/)[1];
    const url = 'https://nogoon.io/' + slug;
    const schemas = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
      .map(m => JSON.parse(m[1]));
    const { Article, FAQPage, BreadcrumbList } = Object.fromEntries(schemas.map(x => [x['@type'], x]));
    assert.equal(Article.mainEntityOfPage, url);
    assert.equal(Article.datePublished, published);
    assert.equal(Article.author.name, 'nogoon');
    assert.equal(BreadcrumbList.itemListElement.at(-1).item, url);
    assert.ok(html.includes('<link rel="canonical" href="' + url + '">'));
    assert.ok(article.includes('<time datetime="' + Article.dateModified + '">Reviewed December 2026</time>'));
    const lastmod = sitemap.split('<loc>' + url + '</loc>')[1].match(/<lastmod>([^<]+)<\/lastmod>/)[1];
    assert.ok(lastmod >= Article.dateModified);
    const [, heading, answer] = article.match(/<h1>(.+?)<\/h1>\s*<p>(.*?)<\/p>/);
    const title = heading.replace(/<\/?span>/g, '');
    assert.equal(title, Article.headline);
    assert.equal(answer.match(/[.!?](?=\s|$)/g).length, 2);
    assert.ok(index.split('class="post-card" href="/' + slug + '">')[1].split('</a>')[0].includes('<h2>' + title + '</h2>'));
    assert.ok(article.includes('nogoon is a porn blocker for Mac and Windows with no off switch: one click, $9 once, no subscription.'));
    assert.ok(article.includes('not affiliated'));
    assert.doesNotMatch(html, /unbreakable|always fails for adults|in 15 seconds/i);
    assert.ok(FAQPage.mainEntity.some(x => x.name === question));
    if (slug.endsWith('windows-11')) assert.match(answer, /\bPC\b/);
    const names = FAQPage.mainEntity.map(q => q.name);
    assert.equal(names.length, 4 + addedQuestions[slug].length);
    for (const q of addedQuestions[slug]) assert.ok(names.includes(q), q);
    for (const q of FAQPage.mainEntity) {
      assert.ok(unescape(article).includes('<h3>' + q.name + '</h3>'));
      assert.ok(unescape(article).includes('<p>' + q.acceptedAnswer.text + '</p>'));
    }
    const table = article.match(/<table\b[\s\S]*?<\/table>/)[0];
    assert.deepEqual([...table.matchAll(/<th scope="col">([^<]+)</g)].map(m => m[1]),
      ['Method', 'Cost', 'Setup time', 'What it covers', 'What undoes it']);
    const ids = [...table.matchAll(/<th scope="row"><a href="#([^"]+)"/g)].map(m => m[1]);
    assert.equal(ids.length, methods);
    assert.ok(article.match(/<ol>/g).length >= 3);
    for (const id of ids) {
      const section = article.split('<h2 id="' + id + '">')[1].split('<h2')[0];
      assert.match(section, /<ol>\s*<li>[\s\S]+?<\/ol>/);
      assert.match(section, /class="method-docs"><a href="(?:https:\/\/|\/source-)/);
    }
  });
}

test('the setup guides link to each other and back from the corresponding comparisons outside the footer', () => {
  for (const slug of guideSlugs) {
    const html = read('public/' + slug + '.html').split('<footer')[0];
    const links = [...guideSlugs, 'porn-blocker-you-cant-turn-off', 'porn-blocker-without-subscription', 'free-porn-blocker'];
    for (const other of links.filter(target => target !== slug)) {
      assert.ok(html.includes('href="/' + other + '"'), slug + ' → ' + other);
    }
    assert.match(html, /href="\/porn-blocker-for-(mac|windows)"/);
  }
  for (const [source, target] of [
    ['porn-blocker-for-mac', pages[0][0]], ['porn-blocker-for-windows', pages[1][0]],
    ['porn-blocker-you-cant-turn-off', pages[2][0]], ['free-porn-blocker', dns], ['porn-blocker-without-subscription', dns],
  ]) {
    const related = read('public/' + source + '.html').split('<div class="fn-related">')[1].split('</div>')[0];
    assert.ok(related.includes('href="/' + target + '"'), source + ' → ' + target);
  }
});
