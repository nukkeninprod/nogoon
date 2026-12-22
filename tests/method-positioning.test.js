import test from 'node:test';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const root = new URL('../public/', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const files = readdirSync(root, {recursive: true});

test('public copy does not offer a paid license or the former desktop price', () => {
  // A competitor may have a monthly price of $9.99. The optional call is $99.
  const retired = /(?:\$\s*9(?:\.00)?|USD\s*9|\b9\s*USD\b|\b9\s+dollars\b)(?!\d|\.\d)|pay once to keep|buy (?:a |the )?permanent (?:block|licen[cs]e)|then pay for ongoing/i;
  for (const name of files.filter(f => /\.(html|xml|md|txt|js|webmanifest)$/i.test(f))) {
    assert.doesNotMatch(read(name), retired, name);
  }
  for (const name of ['Demo.mp4','Democomp.mp4','license-key-buy.png','page-success.png']) {
    assert.equal(existsSync(new URL(name, root)), false, name);
  }
  assert.doesNotMatch(read('ios.html'), /content="[^"]*iPhone forever/i);
});

test('readers have a link to The NoGoon Method before the footer', () => {
  for (const name of files.filter(f => f.endsWith('.html') && (f.startsWith('blog/') ||
      ['index.html','pricing.html','about.html','free-porn-blocker.html','block-porn-permanently.html','session.html'].includes(f)))) {
    const content = read(name).split('<footer')[0];
    assert.match(content, /href="\/method"[^>]*>[^<]*The NoGoon Method/, name);
  }
});

test('the share card and AI guide point to the free cross-device method', () => {
  const page = read('method.html');
  assert.match(page, /data-copy="https:\/\/nogoon\.io\/method"/);
  assert.match(page, /property="og:image" content="https:\/\/nogoon\.io\/og-method\.png"/);
  const png = readFileSync(new URL('og-method.png', root));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200,630]);
  assert.equal(read('method.md'), read('llms-full.txt'));
  for (const name of ['llms.txt','method.md','method.html']) {
    const copy = read(name);
    assert.ok(copy.includes('The NoGoon Method') && copy.includes('Mac, iPhone and home Wi-Fi'), name);
    assert.match(copy, /Mac or Windows/, name);
    assert.match(copy, /No filter catches everything/, name);
    assert.match(copy, /\$99/, name);
  }
});

test('copying the method shares only its public URL and tracks a distinct event', async () => {
  let click, copied, reset;
  const events = [];
  const button = {
    textContent: 'Copy link',
    dataset: { copy: read('method.html').match(/class="share"><button [^>]*data-copy="([^"]+)"/)[1] },
    closest: selector => selector === '.share',
    addEventListener: (_, fn) => { click = fn; }
  };
  runInNewContext(read('method.js'), {
    document: {
      querySelectorAll: selector => selector === '[data-copy]' ? [button] : [],
      getElementById: () => null
    },
    navigator: {clipboard: { writeText: async text => { copied = text; } }},
    track: (...args) => events.push(args),
    setTimeout: fn => { reset = fn; }
  });
  await click();
  assert.equal(copied, 'https://nogoon.io/method');
  assert.deepEqual(events, [['method_link_copy']]);
  reset();
  assert.equal(button.textContent, 'Copy link');
});

test('platform-specific copy distinguishes the timer from free ongoing use and the removable iOS filter', () => {
  const windows = read('windows-download.js');
  assert.match(windows, /Both modes are free/);
  assert.doesNotMatch(windows, /free block[^.]*72 hours/i);
  const name = 'Nogoon — iPhone DNS Filter';
  const profile = read('nogoon-ios.mobileconfig');
  assert.ok(profile.includes(name) && read('ios.html').includes(name));
  assert.doesNotMatch(profile, /permanent porn blocker|works across all apps/i);
  assert.match(profile, /<key>PayloadRemovalDisallowed<\/key>\s*<false\/>/);
});
