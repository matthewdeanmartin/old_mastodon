// docs/HOSTED_MODE.md step 4 ("Check it"), automated against a real Mastodon
// 5.0.0 server set up by `node scripts/hosted-mode.mjs up` with the runbook's
// own snippet and config. Run with `node scripts/hosted-mode.mjs test`.
const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');

const credentials = JSON.parse(readFileSync('docker/hosted-mode/generated/credentials.json', 'utf8'));
const server = credentials.server;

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

// Records every visit to Mastodon's authorization step and to its login page.
function watchServer(context) {
  const seen = { authorize: [], login: 0 };
  context.on('response', response => {
    const url = new URL(response.url());
    if (url.origin !== server || response.request().resourceType() !== 'document') return;
    if (url.pathname === '/oauth/authorize') seen.authorize.push(response.status());
    // The login page being shown (posting the form also answers from this address).
    if (url.pathname === '/auth/sign_in' && response.request().method() === 'GET' && response.status() === 200) seen.login += 1;
  });
  return seen;
}
async function logInOnServer(page) {
  await expect(page).toHaveURL(new RegExp(`^${server}/auth/sign_in`));
  await page.locator('#user_email').fill(credentials.email);
  await page.locator('#user_password').fill(credentials.password);
  await page.locator('#user_password').press('Enter');
}

test('runbook step 4: one sign-in on the server, no Authorize screen, every version signed in', async ({ context, page }) => {
  const seen = watchServer(context);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  // 4.4 A browser that isn't logged in gets the server's normal login page first.
  await page.goto('v4.7/');
  await logInOnServer(page);
  // 4.1 ...then lands in the interface, without an Authorize screen.
  await expect(ready['v4.7'](page)).toBeVisible();
  await expect(page.getByText(`@${credentials.username}`).first()).toBeVisible();
  expect(seen.authorize.length).toBeGreaterThan(0);
  expect(seen.authorize.every(status => status === 302), `authorization pages: ${seen.authorize}`).toBe(true);

  // It really works against the server: post and see it.
  const text = `Posted from hosted Old Mastodon ${Date.now()}`;
  await ready['v4.7'](page).fill(text);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText(text, { exact: true }).first()).toBeVisible();

  // 4.2 All eight versions are signed in already (one sign-in for the whole
  // site, kept by "Stay signed in"): no trip to the server at all.
  const signedIn = seen.authorize.length;
  for (const version of Object.keys(ready)) {
    const other = await context.newPage();
    await other.goto(`${version}/`);
    await expect(ready[version](other), version).toBeVisible();
    await other.close();
  }
  expect(seen.login).toBe(1);
  expect(seen.authorize.length, 'no version went back to the server').toBe(signedIn);
  expect(seen.authorize.every(status => status === 302), `authorization pages: ${seen.authorize}`).toBe(true);

  // 4.3 Signing out shows the sign-in screen with the server filled in, and
  // doesn't sign straight back in.
  await page.locator('.navigation-panel').getByRole('button', { name: 'More' }).click();
  await page.getByText('Logout', { exact: true }).click();
  await page.locator('.modal-root').getByRole('button').last().click();
  await expect(page.getByLabel('Your Mastodon server')).toHaveValue('mastodon.localhost');
  const authorizations = seen.authorize.length;
  await page.waitForTimeout(2000);
  expect(seen.authorize.length).toBe(authorizations);
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  expect(errors).toEqual([]);
});

test('shared_sign_in off: a new tab signs in with just a redirect (nothing to click)', async ({ context, page }) => {
  // The runbook's default is on; this test turns it off for its browser only.
  const config = JSON.parse(readFileSync('docker/hosted-mode/generated/old-mastodon.json', 'utf8'));
  await context.route('**/old_mastodon/old-mastodon.json', route => route.fulfill({ json: { ...config, shared_sign_in: false } }));
  const seen = watchServer(context);
  await page.goto('v4.7/');
  await logInOnServer(page);
  await expect(ready['v4.7'](page)).toBeVisible();
  const other = await context.newPage();
  await other.goto('v2/');
  await expect(ready.v2(other)).toBeVisible();
  expect(seen.login, 'logged in on the server only once').toBe(1);
  expect(seen.authorize.every(status => status === 302), `authorization pages: ${seen.authorize}`).toBe(true);
  expect(await other.evaluate(() => localStorage.getItem('old-mastodon:signin')), 'nothing kept after the tab').toBeNull();
});

test('push notifications: the runbook\'s app allows them and the real server stores the subscription', async ({ context, page }) => {
  // The sign-in screen (where the checkbox is) shows with auto_sign_in off.
  const config = JSON.parse(readFileSync('docker/hosted-mode/generated/old-mastodon.json', 'utf8'));
  await context.route('**/old_mastodon/old-mastodon.json', route => route.fulfill({ json: { ...config, auto_sign_in: false } }));
  await context.grantPermissions(['notifications'], { origin: 'https://old.localhost' });
  // A headless browser can't reach a push service; stand in for its subscription
  // with genuine key material, so the server's own checks apply.
  const { generateKeyPairSync, randomBytes } = require('node:crypto');
  const jwk = generateKeyPairSync('ec', { namedCurve: 'prime256v1' }).publicKey.export({ format: 'jwk' });
  const keys = { p256dh: Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]).toString('base64url'), auth: randomBytes(16).toString('base64url') };
  const endpoint = `https://push.example/send/${randomBytes(8).toString('hex')}`;
  await context.addInitScript(({ endpoint, keys }) => {
    const subscription = { endpoint, toJSON: () => ({ endpoint, keys }), unsubscribe: async () => true };
    PushManager.prototype.subscribe = async () => { window.__subscribed = true; return subscription; };
    PushManager.prototype.getSubscription = async () => (window.__subscribed ? subscription : null);
  }, { endpoint, keys });
  const subscribed = page.waitForResponse(response => response.url() === `${server}/api/v1/push/subscription` && response.request().method() === 'POST');
  await page.goto('v4.7/');
  await expect(page.getByLabel('Your Mastodon server')).toHaveValue('mastodon.localhost');
  await page.getByLabel('Send notifications to this browser').check();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await logInOnServer(page);
  await expect(ready['v4.7'](page)).toBeVisible();
  const response = await subscribed;
  expect(response.status()).toBe(200);
  // What the server stored, read from its database.
  const { execFileSync } = require('node:child_process');
  const stored = JSON.parse(execFileSync('docker', ['compose', '-f', 'docker/hosted-mode/compose.yaml', 'exec', '-T', 'web', 'bin/rails', 'runner',
    `s = Web::PushSubscription.find_by!(endpoint: ${JSON.stringify(endpoint)}); puts({ alerts: s.data&.dig('alerts'), scopes: s.access_token.scopes.to_s, user: s.user.account.username }.to_json)`,
  ], { encoding: 'utf8' }).trim().split('\n').pop());
  expect(stored.user).toBe(credentials.username);
  expect(stored.scopes.split(' ')).toContain('push');
  expect(String(stored.alerts.mention)).toBe('true'); // Stored as the form sent it.
});
