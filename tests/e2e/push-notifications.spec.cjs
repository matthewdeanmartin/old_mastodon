// Push notifications (apps/adapter-push) and the filtered-notifications link.
// A headless browser can't reach a real push service, so the browser's own
// subscribe step is stood in for; everything around it is real: the sign-in
// screen's checkbox, the permission, the `push` scope in the actual sign-in, the
// service worker, the subscription sent to the server, and removal on sign-out.
const { test, expect } = require('@playwright/test');
const { skipUntilMockLockFixed } = require('./mock-lock.cjs');
const origin = 'http://127.0.0.1:3199';
const site = 'http://127.0.0.1:4187';

const ready = {
  v1: page => page.locator('.compose-form textarea').last(),
  v2: page => page.locator('.compose-form textarea').last(),
  v3: page => page.locator('.compose-form textarea').last(),
  v4: page => page.locator('.compose-form textarea').last(),
  'v4.3': page => page.locator('.compose-form textarea').last(),
  'v4.7': page => page.locator('.compose-form textarea').last(),
  v5: page => page.getByRole('heading', { name: 'Old Mastodon', exact: true }),
};

// The browser's push subscription, stood in for.
const fakePushService = () => {
  const subscription = {
    endpoint: 'https://push.example/send/abc123',
    toJSON: () => ({ endpoint: 'https://push.example/send/abc123', keys: { p256dh: 'BKexamplep256dhkey', auth: 'exampleauth' } }),
    unsubscribe: async () => { window.__pushUnsubscribed = (window.__pushUnsubscribed || 0) + 1; return true; },
  };
  if (window.PushManager) {
    PushManager.prototype.subscribe = async function subscribe() { window.__pushSubscribed = true; return subscription; };
    PushManager.prototype.getSubscription = async function getSubscription() { return window.__pushSubscribed ? subscription : null; };
  }
};

function watch(page) {
  const seen = { authorize: [], subscribe: [], unsubscribe: [] };
  page.on('request', request => {
    const url = request.url();
    if (url.startsWith(`${origin}/oauth/authorize`) && request.method() === 'GET') seen.authorize.push(new URL(url).searchParams.get('scope'));
    if (url === `${origin}/api/v1/push/subscription` && request.method() === 'POST') seen.subscribe.push({ body: request.postData(), auth: request.headers().authorization });
    if (url === `${origin}/api/v1/push/subscription` && request.method() === 'DELETE') seen.unsubscribe.push(request.headers().authorization);
  });
  return seen;
}
async function signIn(page, version, { notifications }) {
  await page.goto(`${version}/`);
  const box = page.getByLabel('Send notifications to this browser');
  if (notifications) await box.check();
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready[version](page)).toBeVisible();
}

for (const version of Object.keys(ready)) {
  test(`${version} turns on push notifications when asked on the sign-in screen`, async ({ context, page }) => {
    skipUntilMockLockFixed(test); // See ./mock-lock.cjs
    await context.grantPermissions(['notifications'], { origin: site });
    await context.addInitScript(fakePushService);
    const seen = watch(page);
    await signIn(page, version, { notifications: true });
    expect(seen.authorize[0]).toBe('read write follow push');
    await expect.poll(() => seen.subscribe.length).toBe(1);
    const body = new URLSearchParams(seen.subscribe[0].body);
    expect(body.get('subscription[endpoint]')).toBe('https://push.example/send/abc123');
    expect(body.get('subscription[keys][auth]')).toBe('exampleauth');
    expect(body.get('data[alerts][mention]')).toBe('true');
    expect(seen.subscribe[0].auth).toMatch(/^Bearer ./);
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.getRegistration('/old_mastodon/'))?.scope);
    expect(scope).toBe(`${site}/old_mastodon/`);
  });
}

test('without the box ticked, sign-in asks for no push permission and subscribes nothing', async ({ context, page }) => {
  await context.grantPermissions(['notifications'], { origin: site });
  await context.addInitScript(fakePushService);
  const seen = watch(page);
  await signIn(page, 'v4.7', { notifications: false });
  expect(seen.authorize[0]).toBe('read write follow');
  await page.waitForTimeout(1000);
  expect(seen.subscribe).toEqual([]);
});

test('signing out removes the subscription from the server and the browser', async ({ context, page }) => {
  await context.grantPermissions(['notifications'], { origin: site });
  await context.addInitScript(fakePushService);
  const seen = watch(page);
  await signIn(page, 'v4.7', { notifications: true });
  await expect.poll(() => seen.subscribe.length).toBe(1);
  await page.locator('.navigation-panel').getByRole('button', { name: 'More' }).click();
  await page.getByText('Logout', { exact: true }).click();
  await page.locator('.modal-root').getByRole('button').last().click();
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  expect(seen.unsubscribe).toEqual([seen.subscribe[0].auth]);
});

test('browsers without push support are not offered the checkbox', async ({ context, page }) => {
  await context.addInitScript(() => { delete window.PushManager; });
  await page.goto('v4.7/');
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  await expect(page.getByLabel('Send notifications to this browser')).toHaveCount(0);
});

// v1–v4 can't show Mastodon 4.3+'s filtered notifications, so they link to the server.
for (const version of ['v1', 'v2', 'v3', 'v4']) {
  test(`${version} links to the server's filtered notifications when some are waiting`, async ({ context, page }) => {
    await context.route(`${origin}/api/v2/notifications/policy`, route => route.fulfill({ json: { summary: { pending_requests_count: 2, pending_notifications_count: 3 } } }));
    await signIn(page, version, { notifications: false });
    await page.goto(page.url().split('#')[0] + '#/notifications');
    const link = page.locator('.old-mastodon-filtered-notifications a').first();
    await expect(link).toContainText('3 filtered notifications');
    await expect(link).toHaveAttribute('href', `${origin}/notifications/requests`);
  });
}

test('older servers (no filtered notifications) show no link', async ({ context, page }) => {
  await context.route(`${origin}/api/v2/notifications/policy`, route => route.fulfill({ status: 404, json: { error: 'Not found' } }));
  await signIn(page, 'v2', { notifications: false });
  await page.goto(page.url().split('#')[0] + '#/notifications');
  await expect(page.locator('.notification, .empty-column-indicator').first()).toBeVisible();
  await expect(page.locator('.old-mastodon-filtered-notifications')).toHaveCount(0);
});
