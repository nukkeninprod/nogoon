import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../public/blog/' + file, import.meta.url), 'utf8');
const page = read('k9-web-protection-alternatives.html');
const canonical = 'https://nogoon.io/blog/k9-web-protection-alternatives';

test('K9 recommendations and comparison links work without JavaScript', () => {
  const targets = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(targets).size, targets.length);
  for (const [, target] of page.matchAll(/<a [^>]*href="#([^"]+)"/g)) {
    assert.ok(targets.includes(target), 'missing target ' + target);
  }
  const choices = [...page.matchAll(/class="choice" href="#([^"]+)"/g)].map(match => match[1]);
  assert.deepEqual(choices, ['home', 'child', 'personal']);
  for (const target of choices) assert.ok(page.includes('<div id="' + target + '" class="answer">'));
  const table = page.match(/<tbody>([\s\S]+?)<\/tbody>/)?.[1];
  assert.equal(table.match(/<tr>/g).length, 5);
  for (const filter of ['Cloudflare for Families', 'CleanBrowsing', 'Apple Screen Time', 'Microsoft Family Safety', 'Nogoon']) {
    assert.ok(table.includes('>' + filter + '</a>'), filter);
  }
});

test('K9 resource note cites the canonical guide and keeps its supporting sources', () => {
  const snippet = page.match(/<p id="snippet">([\s\S]+?)<\/p>/)?.[1];
  assert.equal(page.match(/rel="canonical" href="([^"]+)"/)?.[1], canonical);
  assert.equal(snippet.match(/href="([^"]+)"/)?.[1], canonical);
  assert.doesNotMatch(snippet, /download|utm_|target=|onclick|<script/i);
  assert.match(page, /June 30, 2019/);
  assert.ok(page.includes('support.symantec.com/en_US/K9WebProtection.html'));
  for (const domain of ['developers.cloudflare.com', 'cleanbrowsing.org', 'support.apple.com', 'support.microsoft.com']) {
    assert.ok(page.includes('href="https://' + domain + '/'), domain);
  }
  assert.match(page, /<code>1\.1\.1\.3<\/code><code>1\.0\.0\.3<\/code>/);
  assert.ok(page.includes('https://nudity.testcategory.com/'));
  assert.ok(page.includes('Free blocker and method'));
});

test('K9 guide loads the blog reader before its local controls and has printable paths', () => {
  assert.match(page, /src="\/blog\/blog\.js"[\s\S]+src="\/blog\/k9-guide\.js"/);
  assert.ok(read('k9-compass.svg').includes('viewBox='));
  assert.match(read('k9-guide.css'), /@media print[\s\S]*\.answer\[hidden\]\s*\{ display: block !important/);
});
