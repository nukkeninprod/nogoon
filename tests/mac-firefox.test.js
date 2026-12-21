// The Mac script turns Firefox's DNS-over-HTTPS off by enterprise policy and
// must put back exactly what was there. The policy block is run here against a
// temporary preferences file, never against /Library.
import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawnSync } from 'node:child_process';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const setup = fs.readFileSync(path.join(root, 'scripts', 'setup.sh'), 'utf8');
const legacy = fs.readFileSync(path.join(root, 'public', 'go.sh'), 'utf8');
const app = fs.readFileSync(path.join(root, 'wizard', 'src', 'main.js'), 'utf8');

const KEYS = ['EnterprisePoliciesEnabled', 'DNSOverHTTPS__Enabled', 'DNSOverHTTPS__Locked'];
const block = setup.split('# --- NOGOON FIREFOX POLICY ---')[1].split('# --- END NOGOON FIREFOX POLICY ---')[0];
const hasDefaults = process.platform === 'darwin' && spawnSync('which', ['defaults']).status === 0;

test('the Mac script sets the documented Firefox policy keys in the system domain', () => {
  assert.match(block, /FIREFOX_PREFS="\/Library\/Preferences\/org\.mozilla\.firefox"/);
  assert.match(block, /defaults write "\$FIREFOX_PREFS" EnterprisePoliciesEnabled -bool TRUE/);
  assert.match(block, /defaults write "\$FIREFOX_PREFS" DNSOverHTTPS__Enabled -bool FALSE/);
  assert.match(block, /defaults write "\$FIREFOX_PREFS" DNSOverHTTPS__Locked -bool TRUE/);
  for (const key of KEYS) assert.ok(legacy.includes(`/Library/Preferences/org.mozilla.firefox ${key} -bool`), `go.sh sets ${key}`);
});

test('the previous state is written down before anything is changed', () => {
  assert.ok(block.indexOf('> "$FIREFOX_STATE"') < block.indexOf('defaults write "$FIREFOX_PREFS"'));
  assert.match(block, /nogoon_firefox_policy 2>\/dev\/null \|\| true/, 'this step can never stop the installation');
  assert.match(block, /if \[ ! -f "\$FIREFOX_STATE" \]/, 'a second run must not overwrite the saved state');
});

test('the trial cleanup and the app unblock both call the restore script', () => {
  const cleanup = setup.split("<< 'CLEANUP'")[1].split('\nCLEANUP\n')[0];
  assert.match(cleanup, /\/usr\/local\/bin\/nogoon-firefox-restore\.sh \|\| true/);
  const unblock = app.split("ipcMain.handle('install:unblock'")[1].split('ipcMain.handle(')[0];
  assert.match(unblock, /nogoon-firefox-restore\.sh/);
});

function run(before) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nogoon-firefox-'));
  const prefs = path.join(dir, 'org.mozilla.firefox');
  const state = path.join(dir, 'state', 'firefox-policy.before');
  const restore = path.join(dir, 'bin', 'nogoon-firefox-restore.sh');
  const script = block
    .replace('FIREFOX_PREFS="/Library/Preferences/org.mozilla.firefox"', `FIREFOX_PREFS="${prefs}"`)
    .replace('FIREFOX_STATE="/Library/Application Support/nogoon/firefox-policy.before"', `FIREFOX_STATE="${state}"`)
    .replace('FIREFOX_RESTORE="/usr/local/bin/nogoon-firefox-restore.sh"', `FIREFOX_RESTORE="${restore}"`);
  assert.ok(!script.includes('/Library/Preferences') && !script.includes('/usr/local/bin'), 'the test never touches the system');
  for (const [key, value] of Object.entries(before)) execFileSync('defaults', ['write', prefs, key, '-bool', value ? 'TRUE' : 'FALSE']);
  const read = (key) => {
    const out = spawnSync('defaults', ['read', prefs, key], { encoding: 'utf8' });
    return out.status === 0 ? out.stdout.trim() : 'absent';
  };
  const readAll = () => Object.fromEntries(KEYS.map((key) => [key, read(key)]));
  execFileSync('/bin/bash', ['-c', script]);
  const blocked = readAll();
  execFileSync('/bin/bash', ['-c', script]); // a second run keeps the first saved state
  execFileSync('/bin/bash', [restore]);
  const restored = readAll();
  const stateLeft = fs.existsSync(state);
  fs.rmSync(dir, { recursive: true, force: true });
  return { blocked, restored, stateLeft };
}

test('on a Mac with no Firefox policy: set, then removed again', { skip: !hasDefaults }, () => {
  const { blocked, restored, stateLeft } = run({});
  assert.deepStrictEqual(blocked, { EnterprisePoliciesEnabled: '1', DNSOverHTTPS__Enabled: '0', DNSOverHTTPS__Locked: '1' });
  assert.deepStrictEqual(restored, { EnterprisePoliciesEnabled: 'absent', DNSOverHTTPS__Enabled: 'absent', DNSOverHTTPS__Locked: 'absent' });
  assert.strictEqual(stateLeft, false);
});

test('on a Mac that already had Firefox policies: the earlier values come back', { skip: !hasDefaults }, () => {
  const { blocked, restored } = run({ EnterprisePoliciesEnabled: true, DNSOverHTTPS__Enabled: true });
  assert.deepStrictEqual(blocked, { EnterprisePoliciesEnabled: '1', DNSOverHTTPS__Enabled: '0', DNSOverHTTPS__Locked: '1' });
  assert.deepStrictEqual(restored, { EnterprisePoliciesEnabled: '1', DNSOverHTTPS__Enabled: '1', DNSOverHTTPS__Locked: 'absent' });
});
