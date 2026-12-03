// Browser checks for the hosted-mode rehearsal (scripts/hosted-mode.mjs test),
// against the real Mastodon server in docker/hosted-mode. Not part of
// `npm test` or `npm run test:e2e`, which use mastodon_mock.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests/hosted',
  workers: 1,
  timeout: 120000,
  expect: { timeout: 20000 },
  reporter: [['list']],
  use: {
    baseURL: 'https://old.localhost/old_mastodon/',
    browserName: process.env.PLAYWRIGHT_BROWSER || 'chromium',
    // Caddy's local certificate authority isn't trusted by the browser.
    ignoreHTTPSErrors: true,
    actionTimeout: 20000,
    navigationTimeout: 30000,
    trace: 'retain-on-failure',
    // *.localhost already means this machine in browsers; make it explicit.
    // Chromium won't register service workers (push notifications) on a site with a
    // certificate error, even with ignoreHTTPSErrors; treat the local CA's as valid.
    launchOptions: { args: ['--host-resolver-rules=MAP *.localhost 127.0.0.1', '--ignore-certificate-errors'] },
  },
});
