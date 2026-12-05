const { defineConfig } = require('@playwright/test');
const { baseURL, mount } = require('./tests/fixtures/site.cjs');

module.exports = defineConfig({
  testDir: './tests/accessibility',
  workers: 2,
  fullyParallel: true,
  retries: 0,
  use: { baseURL, browserName: 'chromium', trace: 'retain-on-failure' },
  webServer: { command: 'node scripts/serve.mjs ' + mount, url: baseURL },
});
