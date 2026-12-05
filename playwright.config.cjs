const { defineConfig } = require('@playwright/test');
const { resolve } = require('node:path');
const { mount, baseURL } = require('./tests/fixtures/site.cjs');
module.exports = defineConfig({
  testDir:'./tests/e2e', workers:1, retries:0,
  // Fail fast: a stuck test gives up after 20 s, a stuck step or assertion after
  // 10 s, and CI stops after five failures instead of running into the job timeout.
  timeout:20000, expect:{timeout:5000}, maxFailures:process.env.CI ? 5 : 0,
  use:{ baseURL, browserName:process.env.PLAYWRIGHT_BROWSER || 'chromium', trace:'retain-on-failure', actionTimeout:10000, navigationTimeout:10000 },
  webServer:[
    { command:'node scripts/serve.mjs ' + mount, url:baseURL, reuseExistingServer:false },
    { command:`uv run --no-dev --project ${process.env.MASTODON_MOCK_PROJECT || '../mastodon_mock'} --frozen python -X utf8 scripts/serve-mock.py serve --config tests/fixtures/mastodon_mock.toml --in-memory --port 3199`, url:'http://127.0.0.1:3199/api/v1/instance', env:{PYTHONUTF8:'1', UV_PROJECT_ENVIRONMENT:resolve('.test-venv')}, reuseExistingServer:false, timeout:120000 }
  ]
});
