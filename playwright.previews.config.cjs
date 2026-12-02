// Captures the landing page's version previews: `npm run previews`.
// Same servers as the test suite; screenshots come from the mock server's
// made-up accounts, never from a real Mastodon server.
const base = require('./playwright.config.cjs');
module.exports = { ...base, testDir: './tests/previews', maxFailures: 0, timeout: 60000 };
