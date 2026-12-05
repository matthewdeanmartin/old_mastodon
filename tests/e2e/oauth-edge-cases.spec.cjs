// Gate 4 (spec/hosting_automated_test_ideas.md): every version handles a bad or
// abandoned sign-in safely. No code is exchanged for a token unless this tab
// started that sign-in moments ago, and each failure leaves a usable sign-in
// screen. (versions.spec.cjs covers some of these for v1–v4 only.)
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const site = require('../fixtures/site.cjs').baseURL.slice(0, -1);
const versions = ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];

// Watch for any attempt to exchange a code for a token.
function watchTokenRequests(page) {
  const exchanges = [];
  page.on('request', request => { if (request.url() === `${origin}/oauth/token`) exchanges.push(request.url()); });
  return exchanges;
}
// One sign-in in progress per tab, for the whole site (apps/adapter-auth/signin.mjs).
const pendingKey = () => 'old-mastodon:oauth';
const sessionKey = version => `old-mastodon:${version}:session`;
async function setPending(page, version, pending) {
  await page.goto(`${version}/`);
  await page.evaluate(([key, value]) => sessionStorage.setItem(key, JSON.stringify(value)), [pendingKey(version), {
    origin, redirect_uri: `${site}/signed-in/`, returnTo: `${site}/${version}/`, verifier: 'v'.repeat(64), client_id: 'id', client_secret: 'secret', ...pending,
  }]);
}
async function expectSignInScreen(page, version, message) {
  await expect(page.getByRole('alert')).toContainText(message);
  await expect(page).toHaveURL(new RegExp(`/${version.replace('.', '\\.')}/$`));
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeEnabled();
}

for (const version of versions) {
  test.describe(version, () => {
    test('a callback this tab never started is refused', async ({ page }) => {
      const exchanges = watchTokenRequests(page);
      await page.goto(`${version}/?code=stolen&state=anything`);
      await expectSignInScreen(page, version, 'That sign-in has expired');
      expect(exchanges).toEqual([]);
    });

    test('a callback with the wrong state is refused and forgotten', async ({ page }) => {
      await setPending(page, version, { state: 'expected', created: Date.now() });
      const exchanges = watchTokenRequests(page);
      await page.goto(`${version}/?code=stolen&state=forged`);
      await expectSignInScreen(page, version, "couldn't be confirmed");
      expect(await page.evaluate(key => sessionStorage.getItem(key), pendingKey(version))).toBeNull();
      expect(exchanges).toEqual([]);
    });

    test('a sign-in left pending for more than ten minutes is refused', async ({ page }) => {
      await setPending(page, version, { state: 'expected', created: Date.now() - 11 * 60 * 1000 });
      const exchanges = watchTokenRequests(page);
      await page.goto(`${version}/?code=late&state=expected`);
      await expectSignInScreen(page, version, "couldn't be confirmed");
      expect(exchanges).toEqual([]);
    });

    test('declining on the server returns to the sign-in screen', async ({ page }) => {
      await setPending(page, version, { state: 'expected', created: Date.now() });
      const exchanges = watchTokenRequests(page);
      await page.goto(`${version}/?error=access_denied&state=expected`);
      await expectSignInScreen(page, version, 'Sign-in was cancelled');
      expect(exchanges).toEqual([]);
    });

    test('a token without write permission asks to sign in again', async ({ page }) => {
      await page.goto(`${version}/`);
      await page.evaluate(([key, value]) => sessionStorage.setItem(key, JSON.stringify(value)), [sessionKey(version), { origin, token: 'mock_token', scope: 'read' }]);
      await page.reload();
      await expectSignInScreen(page, version, 'Please sign in again');
      expect(await page.evaluate(key => sessionStorage.getItem(key), sessionKey(version))).toBeNull();
    });

    test('servers without https, and other schemes, are refused', async ({ page }) => {
      for (const server of ['http://example.org', 'javascript:alert(1)', 'https://user:pass@example.org', 'https://example.org/path']) {
        await page.goto(`${version}/`);
        await page.getByLabel('Your Mastodon server').fill(server);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await expect(page.getByRole('alert')).toContainText('https');
        await expect(page).toHaveURL(new RegExp(`/${version.replace('.', '\\.')}/$`));
      }
    });

    test('in hosted mode a refused callback shows the error instead of signing in again', async ({ context, page }) => {
      await context.route(`${site}/old-mastodon.json`, route => route.fulfill({ json: { server: origin, client_id: 'id', client_secret: 'secret' } }));
      const authorizations = [];
      page.on('request', request => { if (request.url().startsWith(`${origin}/oauth/authorize`)) authorizations.push(request.url()); });
      await page.goto(`${version}/?code=stolen&state=anything`);
      await expectSignInScreen(page, version, 'That sign-in has expired');
      await expect(page.getByLabel('Your Mastodon server')).toHaveValue('127.0.0.1:3199');
      expect(authorizations).toEqual([]);
    });
  });
}
