import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = readFileSync(new URL('../public/windows-download.js', import.meta.url), 'utf8');

// A small stand-in for the page: enough of the DOM for the script to run.
function page() {
  const events = [];
  const node = () => {
    const self = {
      style: {}, children: [], listeners: {}, parts: {}, removed: false, focused: 0,
      addEventListener(type, handler) { self.listeners[type] = handler; },
      appendChild(child) { self.children.push(child); child.parent = self; },
      remove() { self.removed = true; self.parent.children = self.parent.children.filter(child => child !== self); },
      focus() { self.focused += 1; },
      querySelector(selector) { return self.parts[selector] ||= node(); },
    };
    return self;
  };
  const button = node();
  button.closest = selector => selector === '.hero-download';
  button.querySelector = () => null;
  const keys = {};
  const document = {
    head: node(), body: node(),
    querySelector: () => null,
    querySelectorAll: selector => (selector === 'a.download-btn' ? [button] : []),
    getElementById: id => document.head.children.find(child => child.id === id) || null,
    createElement: () => node(),
    addEventListener(type, handler) { keys[type] = handler; },
    removeEventListener(type) { delete keys[type]; },
  };
  const window = { track: (name, data) => events.push([name, data]) };
  runInNewContext(source, { document, window, URLSearchParams, location: { search: '?platform=windows' } });
  return { document, button, events, keys };
}

test('the script stays readable by the test that decodes it as a URL', () => {
  assert.doesNotThrow(() => decodeURIComponent(source));
});

test('clicking a Windows download shows the three steps past the blue screen', () => {
  const { document, button, events } = page();
  assert.equal(document.body.children.length, 0);
  button.listeners.click();
  assert.deepEqual(events.map(event => event[0]), ['windows_download_requested', 'windows_help_shown']);
  const [overlay] = document.body.children;
  assert.match(overlay.innerHTML, /Your download has started/);
  assert.match(overlay.innerHTML, /Open Nogoon-Setup-0\.2\.1\.exe/);
  assert.match(overlay.innerHTML, /<b>More info<\/b>, then <b>Run anyway<\/b>/);
  assert.match(overlay.innerHTML, /Click Yes/);
  assert.match(overlay.innerHTML, /not code-signed yet/);
  assert.match(overlay.innerHTML, /href="\/api\/windows\?action=download"/);
  assert.equal(document.head.children.length, 1);
  assert.match(document.head.children[0].textContent, /\.ng-wh\{/);
  assert.equal(overlay.parts['.ng-wh-close'].focused, 1);
});

test('the screen opens once, closes with Escape and can open again', () => {
  const { document, button, events, keys } = page();
  button.listeners.click();
  button.listeners.click();
  assert.equal(document.body.children.length, 1);
  keys.keydown({ key: 'a' });
  assert.equal(document.body.children.length, 1);
  keys.keydown({ key: 'Escape' });
  assert.equal(document.body.children.length, 0);
  assert.equal(keys.keydown, undefined);
  const closed = events.find(event => event[0] === 'windows_help_closed');
  assert.equal(closed[1].how, 'escape');
  assert.equal(closed[1].os, 'win');
  assert.equal(button.focused, 1);
  button.listeners.click();
  assert.equal(document.body.children.length, 1);
  assert.equal(document.head.children.length, 1);
});

test('the close button, the backdrop and the retry link are wired', () => {
  const { document, button, events } = page();
  button.listeners.click();
  const overlay = document.body.children[0];
  overlay.listeners.click({ target: overlay.parts['.ng-wh-close'] });
  assert.equal(document.body.children.length, 1);
  overlay.parts['.ng-wh-retry'].listeners.click();
  assert.ok(events.some(event => event[0] === 'windows_help_retry'));
  overlay.listeners.click({ target: overlay });
  assert.equal(document.body.children.length, 0);
  assert.equal(events.at(-1)[1].how, 'backdrop');
  button.listeners.click();
  document.body.children[0].parts['.ng-wh-close'].listeners.click();
  assert.equal(events.at(-1)[1].how, 'button');
});
