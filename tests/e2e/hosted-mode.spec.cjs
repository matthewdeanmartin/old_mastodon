// Hosted mode (docs/HOSTED_MODE.md): an admin's copy with old-mastodon.json next
// to the versions. The test serves that file itself and registers the "admin's"
// app with the mock first, as the admin would in the Rails console.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const site = require('../fixtures/site.cjs').baseURL.slice(0, -1);
const versions = ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];

// What each interface shows once it has started.
const ready = {
  v0: page => page.locator('.dashboard__current-user__username'),
  v1: page => page.locator('.compose-form textarea').last(),
  v2: page => page.locator('.compose-form textarea').last(),
  v3: page => page.locator('.compose-form textarea').last(),
  v4: page => page.locator('.compose-form textarea').last(),
  'v4.3': page => page.locator('.compose-form textarea').last(),
  'v4.7': page => page.locator('.compose-form textarea').last(),
  v5: page => page.getByRole('heading', { name: 'Old Mastodon', exact: true }),
};

async function adminApp(request) {
  const response = await request.post(`${origin}/api/v1/apps`, { form: {
    client_name: 'Old Mastodon (hosted)', scopes: 'read write follow',
    // Every version signs in through the one callback page.
    redirect_uris: `${site}/signed-in/`,
  } });
  return response.json();
}

// Serve old-mastodon.json to every page in this browser context, and record
// whether any page registered its own app.
async function host(context, config) {
  const registered = [];
  await context.route(`${site}/old-mastodon.json`, route => route.fulfill({ json: config }));
  context.on('request', request => {
    if (request.method() === 'POST' && request.url() === `${origin}/api/v1/apps`) registered.push(request.url());
  });
  return registered;
}

for (const version of versions) {
  test(`${version} goes straight to the hosted server's sign-in with the admin's app`, async ({ context, page, request }) => {
    const app = await adminApp(request);
    const registered = await host(context, { hosted: true, server: origin, client_id: app.client_id, client_secret: app.client_secret });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${version}/`);
    // No server field to fill in: the page leaves for the server's authorization
    // step at once (the mock still asks which test account to use).
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(ready[version](page)).toBeVisible();
    expect(registered).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test('hosted mode can share one sign-in between versions and tabs', async ({ context, page, request }) => {
  const app = await adminApp(request);
  await host(context, { server: origin, client_id: app.client_id, client_secret: app.client_secret, shared_sign_in: true });
  const authorizations = [];
  // Count the redirects to the server's authorization step (the mock's account
  // picker then posts back to the same address).
  context.on('request', request => { if (request.method() === 'GET' && request.url().startsWith(`${origin}/oauth/authorize`)) authorizations.push(request.url()); });
  await page.goto('v4.7/');
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready['v4.7'](page)).toBeVisible();
  expect(authorizations).toHaveLength(1);
  // Another version, in a new tab, starts signed in.
  const other = await context.newPage();
  await other.goto('v2/');
  await expect(ready.v2(other)).toBeVisible();
  expect(authorizations).toHaveLength(1);
  // Signing out ends the shared sign-in and does not bounce straight back.
  await page.locator('.navigation-panel').getByRole('button', { name: 'More' }).click();
  await page.getByText('Logout', { exact: true }).click();
  await page.locator('.modal-root').getByRole('button').last().click();
  await expect(page.getByLabel('Your Mastodon server')).toHaveValue('127.0.0.1:3199');
  expect(await page.evaluate(() => localStorage.getItem('old-mastodon:signin'))).toBeNull();
  expect(authorizations).toHaveLength(1);
});

test('a shared sign-in that stopped working is dropped and signs in again', async ({ context, page, request }) => {
  const app = await adminApp(request);
  await host(context, { server: origin, client_id: app.client_id, client_secret: app.client_secret, shared_sign_in: true });
  // Plant it from the landing page (same origin), since v4.7 would leave at once.
  await page.goto('./');
  await page.evaluate(origin => localStorage.setItem('old-mastodon:signin', JSON.stringify({ origin, token: 'revoked-token', scope: 'read write follow' })), origin);
  await page.goto('v4.7/');
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready['v4.7'](page)).toBeVisible();
  const shared = JSON.parse(await page.evaluate(() => localStorage.getItem('old-mastodon:signin')));
  expect(shared.token).not.toBe('revoked-token');
});

test('the shipped config disables hosted mode and shows ordinary sign-in', async ({ page }) => {
  const registered = [];
  page.on('request', request => { if (request.url() === `${origin}/api/v1/apps`) registered.push(request.url()); });
  const configResponse = page.waitForResponse(`${site}/old-mastodon.json`);
  await page.goto('v4.7/');
  const config = await configResponse;
  expect(config.ok()).toBe(true);
  expect(await config.json()).toEqual({ hosted: false });
  await expect(page.getByLabel('Your Mastodon server')).toHaveValue('mastodon.social');
  expect(registered).toEqual([]);
});
