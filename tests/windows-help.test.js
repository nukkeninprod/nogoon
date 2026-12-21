import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { createHash, webcrypto } from 'node:crypto';
import { WINDOWS_DOWNLOAD, WINDOWS_VERSION } from '../lib/windows-funnel.js';

const script = readFileSync(new URL('../public/windows-download.js', import.meta.url), 'utf8');
const installPage = readFileSync(new URL('../public/windows-install.html', import.meta.url), 'utf8');
const digest = '8aaa2003de773489c99c07c03e9ed66daddfae6c5540e06a0ae64b81962a37ef';

function page({ pathname = '/', search = '', userAgent = 'Windows NT 10.0', source = script, modal = true, reducedMotion = false } = {}) {
  const events = [], styles = [];
  let active, shown;
  function element() {
    const listeners = {};
    return {
      dataset: {}, classList: { add() {}, remove() {} },
      focus() { active = this; },
      addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
      fire(type, data = {}) { listeners[type]?.forEach(fn => fn({ target: this, ...data })); },
      click() { this.fire('click'); },
    };
  }
  const link = { ...element(), href: '/mac.dmg', closest: () => true, querySelector: () => null };
  const checkFile = { ...element(), hidden: true };
  function panel() {
    const parts = {};
    return {
      ...element(),
      insertAdjacentHTML(position, html) {
        assert.equal(position, 'afterbegin');
        this.innerHTML = html + this.innerHTML;
      },
      querySelector(selector) {
        assert.ok(this.innerHTML.includes(selector.slice(1)), selector);
        return parts[selector] ??= element();
      },
    };
  }
  const example = panel();
  example.innerHTML = installPage.split('class="ngw-example">')[1].split('</div>')[0];
  const heroAsk = element();
  const document = {
    querySelector(selector) {
      if (selector === 'dialog.ngw') return shown;
      if (selector === 'main a.button') return link;
      if (selector === '[data-check-file]') return checkFile;
      if (selector === 'main .ngw-example') return example;
      return {};
    },
    querySelectorAll: selector => ({ 'a.download-btn': [link], '.ask-ai a': [heroAsk] }[selector] || []),
    head: { appendChild: style => styles.push(style.href) },
    body: { appendChild: dialog => { shown = dialog; } },
    createElement(tag) {
      if (tag !== 'dialog' || !modal) return {};
      return {
        ...panel(),
        setAttribute(name, value) { this[name] = value; },
        showModal() { this.open = true; },
        getBoundingClientRect: () => ({ left: 10, top: 10, right: 700, bottom: 700 }),
        close(value) { this.returnValue = value; this.fire('close'); },
        remove() { shown = undefined; },
      };
    },
  };
  runInNewContext(source, {
    document, navigator: { userAgent }, URLSearchParams, location: { search, pathname },
    window: {
      crypto: webcrypto, track: (name, data) => events.push({ name, ...data }),
      matchMedia: query => ({ matches: reducedMotion && query === '(prefers-reduced-motion: reduce)' }),
    },
  });
  return { link, checkFile, example, heroAsk, events, styles, get dialog() { return shown; }, get focus() { return active; } };
}

test('Windows setup opens from Downloads, offers both modes, and uses the same ChatGPT link as the hero', () => {
  const landing = page();
  landing.link.click();
  const help = page({ pathname: '/windows-install.html' });
  for (const html of [landing.dialog.innerHTML, installPage]) {
    const steps = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].slice(0, 3).map(m => m[1]);
    assert.match(steps[0], /Downloads.*double-click.*Nogoon-Setup-/);
    assert.doesNotMatch(steps[0], /Ctrl|Check file|ngw-check|<button/);
    assert.match(steps[2], /Block permanently.*\$9 once.*Block 72 hours \(free\)/);
    assert.match(html, /Why does Windows show this\?[\s\S]*?isn’t digitally signed[\s\S]*?Ask ChatGPT if it’s safe[\s\S]*?mailto:support@nogoon.io/);
  }
  for (const [view, scope, location] of [
    [landing, landing.dialog, 'windows_help'], [help, help.example, 'windows_install_page'],
  ]) {
    const ask = scope.querySelector('.ngw-ask');
    assert.equal(ask.href, landing.heroAsk.href);
    assert.match(decodeURIComponent(ask.href), /porn blocker app for Windows/);
    assert.equal(ask.hidden, false);
    ask.click();
    assert.equal(view.events.at(-1).name, 'click_ask_gpt');
    assert.equal(view.events.at(-1).location, location);
  }
});

test('SmartScreen demo precedes the explanation and respects reduced motion on both surfaces', () => {
  assert.match(installPage, /class="ngw-example">\s*<h3>Why does Windows show this/);
  const landing = page();
  landing.link.click();
  assert.match(landing.dialog.innerHTML, /class="ngw-movie"[\s\S]+Why does Windows show this/);
  assert.match(landing.dialog.innerHTML, /More info[\s\S]+Don’t run/);
  const standalone = page({ pathname: '/windows-install.html', reducedMotion: true });
  for (const [panel, autoplay] of [[landing.dialog, true], [standalone.example, false]]) {
    const image = panel.querySelector('.ngw-movie');
    const toggle = panel.querySelector('.ngw-motion');
    assert.equal(toggle.hidden, false);
    for (const playing of [autoplay, !autoplay, autoplay]) {
      assert.equal(image.src, playing ? '/windows-smartscreen.gif' : '/windows-smartscreen.png');
      assert.match(toggle.innerHTML, playing ? /Stop GIF/ : /Play GIF/);
      toggle.click();
    }
  }
  assert.deepEqual(standalone.events, []);
  assert.deepEqual(landing.events.map(e => e.name), ['windows_download_requested', 'windows_help_shown']);
});

test('SmartScreen artwork matches the current installer and ships with a static alternative', () => {
  assert.equal(WINDOWS_VERSION, '0.2.1', 'Update the filename shown in the SmartScreen GIF with the release');
  const asset = ext => readFileSync(new URL('../public/windows-smartscreen.' + ext, import.meta.url));
  const gif = asset('gif');
  assert.equal(gif.subarray(0, 6).toString(), 'GIF89a');
  assert.ok(gif.includes('NETSCAPE2.0'));
  const png = asset('png');
  assert.equal(png.readUInt32BE(16), gif.readUInt16LE(6));
  assert.equal(png.readUInt32BE(20), gif.readUInt16LE(8));
});

test('Windows help page can check a previous download directly without recording a download', () => {
  const html = readFileSync(new URL('../public/windows-install.html', import.meta.url), 'utf8');
  assert.ok(html.includes(WINDOWS_DOWNLOAD.split('/').pop()));
  assert.match(html, /data-check-file hidden/);
  assert.match(html, /windows_install_page.*windows_download_requested/);
  assert.match(html, /data-event="help_smartscreen"/);
  assert.match(html, /data-event="help_other"/);
  for (const pathname of ['/windows-install', '/windows-install.html']) {
    const p = page({ pathname, userAgent: 'Macintosh' });
    assert.equal(p.checkFile.hidden, false);
    p.checkFile.click();
    assert.equal(p.dialog.querySelector('.ngw-verify').hidden, false);
    assert.equal(p.events[0].source, 'check_file');
    p.dialog.close();
    assert.equal(p.focus, p.checkFile);
    p.link.click();
    assert.equal(p.events.at(-1).source, 'download');
    assert.deepEqual(p.events.map(e => e.name), ['windows_help_shown', 'windows_help_closed', 'windows_help_shown']);
  }
});

test('Windows opens one guide on request, preserving the download URL and the current release', () => {
  const p = page({ search: '?platform=windows', userAgent: 'Macintosh' });
  assert.equal(p.dialog, undefined);
  assert.deepEqual(p.styles, ['/windows-help.css']);
  assert.equal(p.link.href, '/api/windows?action=download');
  p.link.click();
  const dialog = p.dialog;
  assert.ok(dialog.open);
  assert.equal(dialog['aria-labelledby'], 'ngw-title');
  assert.ok(dialog.innerHTML.includes(WINDOWS_DOWNLOAD.split('/').pop()));
  assert.ok(dialog.innerHTML.includes('releases/tag/v' + WINDOWS_VERSION));
  assert.ok(dialog.innerHTML.includes(digest));
  assert.match(dialog.innerHTML, /isn’t digitally signed/);
  assert.doesNotMatch(dialog.innerHTML, /Run anyway|your download has started/i);
  assert.equal(p.events[0].version, WINDOWS_VERSION);
  assert.deepEqual(p.events.map(e => e.name), ['windows_download_requested', 'windows_help_shown']);
  p.link.click();
  assert.equal(p.dialog, dialog);
  assert.equal(p.events.filter(e => e.name === 'windows_help_shown').length, 1);
});

test('Mac keeps the original link and older browsers can still download without a dialog', () => {
  for (const p of [page({ userAgent: 'Macintosh' }), page({ search: '?platform=mac' })]) {
    p.link.click();
    assert.equal(p.link.href, '/mac.dmg');
    assert.deepEqual(p.styles, []);
    assert.deepEqual(p.events, []);
  }
  const p = page({ modal: false });
  p.link.click();
  assert.equal(p.link.href, '/api/windows?action=download');
  assert.deepEqual(p.events.map(e => e.name), ['windows_download_requested']);
});

test('verification, back, retry and dismiss actions preserve focus and track the correct events', () => {
  const p = page();
  p.link.click();
  const find = name => p.dialog.querySelector('.ngw-' + name);
  find('check').click();
  assert.equal(find('steps').hidden, true);
  assert.equal(p.focus, find('back'));
  find('back').click();
  assert.equal(find('verify').hidden, true);
  assert.equal(p.focus, find('check'));
  assert.ok(p.dialog.innerHTML.includes('class="ngw-retry" href="' + p.link.href + '"'));
  find('retry').click();
  assert.equal(p.events.at(-2).name, 'download_click');
  assert.equal(p.events.at(-2).location, 'windows_help_retry');
  assert.equal(p.events.at(-1).name, 'windows_help_retry');
  find('close').click();
  assert.equal(p.events.at(-1).how, 'button');
  assert.equal(p.focus, p.link);
  p.link.click();
  p.dialog.fire('click', { clientX: 25, clientY: 20 });
  assert.ok(p.dialog.open);
  p.dialog.fire('click', { clientX: 0, clientY: 0 });
  assert.equal(p.events.at(-1).how, 'backdrop');
  p.link.click();
  p.dialog.close();
  assert.equal(p.events.at(-1).how, 'escape');
  assert.equal(p.dialog, undefined);
});

test('local check accepts only matching bytes, handles read errors, and never tracks file details', async () => {
  // Exercise the real Web Crypto path with a tiny fixture in place of the release.
  const data = Buffer.from('mock installer');
  const hash = createHash('sha256').update(data).digest('hex');
  const p = page({ source: script.replace('78521580', String(data.length)).replace(digest, hash) });
  p.link.click();
  const find = name => p.dialog.querySelector('.ngw-' + name);
  find('check').click();
  const status = find('status');
  const input = find('input');
  const file = { name: 'private.exe', size: data.length, arrayBuffer: async () => data };
  const done = async () => {
    for (let i = 0; i < 100 && status.dataset.state === 'checking'; i++) {
      await new Promise(resolve => setTimeout(resolve, 5));
    }
    return status.dataset.state;
  };
  input.files = [file];
  input.fire('change');
  assert.equal(input.value, '');
  assert.equal(await done(), 'match');
  const drop = change => find('picker').fire('drop', {
    preventDefault() {}, dataTransfer: { files: [{ ...file, ...change }] },
  });
  drop({ arrayBuffer: async () => Buffer.alloc(data.length) });
  assert.equal(await done(), 'mismatch');
  drop({ size: 0 });
  assert.equal(status.dataset.state, 'mismatch');
  drop({ arrayBuffer: async () => { throw Error('unreadable'); } });
  assert.equal(await done(), 'error');
  assert.deepEqual(p.events.map(e => e.name), ['windows_download_requested', 'windows_help_shown']);
  drop({});
  find('retry').click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(status.textContent, '');
  assert.equal(find('verify').hidden, true);
});
