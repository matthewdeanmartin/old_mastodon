import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';

if (process.platform !== 'win32') throw new Error('This smoke test uses Windows WebView2.');
const reservation = createServer();
await new Promise(resolve => reservation.listen(0, '127.0.0.1', resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const executable = process.argv.slice(2).find(arg => !arg.startsWith('--')) || 'src-tauri/target/debug/old-mastodon-desktop.exe';
const profile = mkdtempSync(join(tmpdir(), 'old-mastodon-test-'));
const child = spawn(resolve(executable), [], {
  windowsHide: true,
  env: { ...process.env, WEBVIEW2_USER_DATA_FOLDER: profile,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` },
});
let browser;
try {
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error('Desktop host exited before connecting');
    try { browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`); break; }
    catch { await new Promise(resolve => setTimeout(resolve, 250)); }
  }
  assert.ok(browser, 'WebView2 debugging endpoint');
  const page = browser.contexts()[0].pages()[0];
  await page.waitForURL('https://tauri.localhost/old_mastodon/**');
  const response = await page.reload();
  assert.match(response.headers()['content-security-policy'], /frame-ancestors 'none'/);
  assert.match(response.headers()['permissions-policy'], /accelerometer=\(\)/);
  assert.equal(await page.evaluate(() => document.featurePolicy.allowsFeature('accelerometer')), false);
  assert.equal(await page.locator('a[href$="/README.md#installation-options"]').count(), 1);
  assert.equal(await page.locator('.card[data-preview]').count(), 8);
  const callback = await page.evaluate(() => window.oldMastodonDesktopCallback);
  assert.match(callback, /^http:\/\/127\.0\.0\.1:\d+\/callback$/);
  assert.equal((await fetch(callback + '?state=wrong&code=unused')).status, 400);
  for (const version of ['v0','v1','v2','v3','v4','v4.3','v4.7','v5']) {
    await page.goto(`https://tauri.localhost/old_mastodon/${version}/`);
    await page.getByLabel('Your Mastodon server').waitFor();
  }
  if (process.argv.includes('--oauth')) {
    const { checkDesktopLogin } = await import('./smoke-desktop-login.mjs');
    await checkDesktopLogin(page, callback);
  }
  console.log('WebView2 enforced the native policies and loaded all eight clients.');
} finally {
  await browser?.close();
  if (child.exitCode === null && child.signalCode === null) {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
  rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
}
