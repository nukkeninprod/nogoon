// Disposable Windows runner only. Payments are mocked; packaged installation is real.
import { _electron as electron } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
if (process.platform !== 'win32' || process.env.CI !== 'true') throw new Error('Disposable Windows CI only');
const out = path.resolve('test-results'); fs.mkdirSync(out, { recursive: true });
const installDir = path.join(process.env.RUNNER_TEMP, 'Nogoon-installed');
const { version } = JSON.parse(fs.readFileSync('wizard/package.json', 'utf8'));
const installer = path.resolve(`wizard/dist/Nogoon-Setup-${version}.exe`);
const env = { ...process.env, NOGOON_NO_TRACK: '1', NOGOON_DESKTOP: '1', NOGOON_SKIP_BROWSER_CLOSE: '1' };
delete env.ELECTRON_RUN_AS_NODE;
const script = path.join(installDir, 'resources', 'scripts', 'setup.ps1');
let app;
function cleanup() {
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Action', 'Cleanup'], { env, stdio: 'pipe', timeout: 120000 });
}
async function start() {
  app = await electron.launch({ executablePath: path.join(installDir, 'Nogoon.exe'), env, timeout: 60000 });
  await app.evaluate(({ shell }) => {
    globalThis.__external = [];
    globalThis.__requests = [];
    shell.openExternal = async url => { globalThis.__external.push(url); };
    globalThis.fetch = async url => {
      globalThis.__requests.push(String(url));
      throw new Error('Offline desktop test');
    };
  });
  const page = await app.firstWindow(); await page.waitForLoadState('domcontentloaded');
  assert.equal(await app.evaluate(({ app }) => app.getVersion()), version);
  await page.locator('.logo-svg').evaluate(img => img.decode());
  return page;
}
async function assertNoCheckout() {
  assert.deepEqual(await app.evaluate(() => globalThis.__external), []);
  assert.deepEqual(await app.evaluate(() => globalThis.__requests.filter(url => /checkout|check-payment|activate/.test(url))), []);
}
async function done(page, permanent) {
  await page.waitForFunction(() => ['screen-done', 'screen-error'].some(id => !document.getElementById(id).classList.contains('hidden')), null, { timeout: 120000 });
  if (await page.locator('#screen-error').isVisible()) throw new Error(await page.locator('#error-msg').innerText());
  assert.equal((await page.locator('#done-title').innerText()).includes('Ongoing'), permanent);
}
try {
  execFileSync(installer, ['/S', `/D=${installDir}`], { env, stdio: 'pipe', timeout: 120000 });
  assert.ok(fs.existsSync(path.join(installDir, 'Nogoon.exe'))); assert.ok(fs.existsSync(script));
  let page = await start();
  assert.equal(await app.evaluate(({ app }) => app.isPackaged), true);
  assert.equal(await page.locator('#win-close').isVisible(), true);
  assert.equal(await page.locator('#btn-free').innerText(), 'Try for 72 hours');
  assert.equal(await page.locator('#btn-permanent').innerText(), 'Ongoing block');
  await page.screenshot({ path: path.join(out, 'windows-home.png') });
  page.once('dialog', dialog => dialog.dismiss()); await page.locator('#btn-free').click();
  assert.equal((await page.evaluate(() => window.nogoon.checkState())).state, 'none');
  page.once('dialog', dialog => dialog.accept()); await page.locator('#btn-free').click(); await done(page, false);
  const state = await page.evaluate(() => window.nogoon.checkState());
  assert.equal(state.state, 'free'); assert.ok(Date.parse(state.expiresAt) > Date.now());
  await page.screenshot({ path: path.join(out, 'windows-free.png') });
  await app.close(); app = null;
  page = await start(); await done(page, false);
  await page.locator('#btn-permanent-2').click();
  await page.locator('#btn-cancel').click();
  assert.ok(await page.locator('#screen-done').isVisible());
  assert.equal((await page.evaluate(() => window.nogoon.checkState())).state, 'free');
  await page.locator('#btn-permanent-2').click();
  page.once('dialog', dialog => dialog.accept()); await page.locator('#btn-activate').click(); await done(page, true);
  await assertNoCheckout();
  assert.equal(await page.locator('#done-shield').isVisible(), true);
  await page.locator('#done-shield').evaluate(img => img.decode());
  assert.equal((await page.evaluate(() => window.nogoon.checkState())).state, 'permanent');
  await page.screenshot({ path: path.join(out, 'windows-permanent.png') });
  await app.close(); app = null; cleanup();
  page = await start(); await page.locator('#btn-permanent').click();
  assert.ok(await page.locator('#screen-confirm').isVisible());
  await page.screenshot({ path: path.join(out, 'windows-confirm.png') });
  await page.locator('#btn-cancel').click();
  assert.ok(await page.locator('#screen-home').isVisible());
  await page.locator('#btn-permanent').click();
  page.once('dialog', dialog => dialog.accept()); await page.locator('#btn-activate').click(); await done(page, true);
  assert.equal((await page.evaluate(() => window.nogoon.checkState())).state, 'permanent');
  await assertNoCheckout();
  console.log('PASS: packaged NSIS install, timed block, restart, cancel, timed to ongoing and direct ongoing without checkout.');
} catch (error) {
  if (app) { try { const page = await app.firstWindow(); await page.screenshot({ path: path.join(out, 'windows-failure.png') }); console.error((await page.locator('body').innerText()).slice(-3000)); } catch {} }
  throw error;
} finally {
  if (app) await app.close();
  if (fs.existsSync(script)) {
    try { cleanup(); }
    catch (error) { console.error('Final cleanup failed:', error.stderr?.toString() || error.message); process.exitCode = 1; }
  }
}
