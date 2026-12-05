// Gate 3 (spec/hosting_automated_test_ideas.md): the access token goes only to
// the signed-in server. Over a session in each version: every request carrying
// it goes to that server; it never appears in a URL to anyone else (Mastodon's
// own streaming may carry it in the WebSocket address, to the server), nor in
// the page address, a referrer, a cookie or long-lived storage.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const site = require('../fixtures/site.cjs').baseURL.slice(0, -1);
const serverHost = new URL(origin).host;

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
// Screens to visit after signing in (hash routes), per version.
const routes = (version, alice, post) => {
  if (version === 'v0') return ['/', '/@alice', `/@alice/${post}`, '/@alice/followers'];
  const classic = ['v1', 'v2'].includes(version);
  return [
    '/notifications',
    classic ? `/accounts/${alice}` : '/@alice',
    classic ? `/statuses/${post}` : `/@alice/${post}`,
    version === 'v5' ? '/home' : '/timelines/home',
  ];
};

async function run(page, context, version, request, hosted) {
  const traffic = [];
  page.on('request', r => traffic.push({ url: r.url(), headers: r.headers() }));
  page.on('websocket', ws => traffic.push({ url: ws.url(), headers: {}, websocket: true }));
  const alice = await (await request.get(`${origin}/api/v1/accounts/lookup?acct=alice`)).json();
  const post = await (await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: `Token containment ${version}` } })).json();
  if (hosted) {
    const app = await (await request.post(`${origin}/api/v1/apps`, { form: { client_name: 'hosted', scopes: 'read write follow', redirect_uris: `${site}/signed-in/` } })).json();
    await context.route(`${site}/old-mastodon.json`, route => route.fulfill({ json: { server: origin, client_id: app.client_id, client_secret: app.client_secret, shared_sign_in: true } }));
    await page.goto(`${version}/`);
  } else {
    await page.goto(`${version}/`);
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  }
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready[version](page)).toBeVisible();
  const token = JSON.parse(await page.evaluate(key => sessionStorage.getItem(key), `old-mastodon:${version}:session`)).token;
  expect(token).toBeTruthy();
  for (const route of routes(version, alice.id, post.id)) {
    await page.goto(page.url().split('#')[0] + '#' + route);
    await page.waitForLoadState('networkidle').catch(() => {});
  }
  return { token, traffic };
}

function checkTraffic(token, traffic) {
  const bearer = traffic.filter(r => (r.headers.authorization || '').includes(token));
  expect(bearer.length).toBeGreaterThan(0);
  for (const r of bearer) expect(new URL(r.url).host, `token sent to ${r.url}`).toBe(serverHost);
  for (const r of traffic.filter(r => r.url.includes(token))) {
    // Only Mastodon's streaming connection, to the server, may carry it in the address.
    expect(r.websocket && new URL(r.url).host === serverHost, `token in the address ${r.url}`).toBe(true);
  }
  for (const r of traffic) expect(r.headers.referer || '', `token in the referrer of ${r.url}`).not.toContain(token);
}

for (const version of Object.keys(ready)) {
  test(`${version} keeps the access token between this tab and the server`, async ({ page, context, request }) => {
    const { token, traffic } = await run(page, context, version, request, false);
    checkTraffic(token, traffic);
    expect(page.url()).not.toContain(token);
    expect(JSON.stringify(await context.cookies())).not.toContain(token);
    // "Stay signed in" (the default) keeps it under the one sign-in key, nowhere else.
    const stored = await page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
    for (const [key, value] of Object.entries(stored)) if (key !== 'old-mastodon:signin') expect(value, `token in localStorage under ${key}`).not.toContain(token);
    expect(JSON.parse(stored['old-mastodon:signin']).token).toBe(token);
  });
}

test('hosted shared sign-in keeps the token in localStorage only for the configured server', async ({ page, context, request }) => {
  const { token, traffic } = await run(page, context, 'v4.7', request, true);
  checkTraffic(token, traffic);
  const shared = JSON.parse(await page.evaluate(() => localStorage.getItem('old-mastodon:signin')));
  expect(shared).toEqual({ origin, token, scope: expect.any(String) });
});

test('with "Stay signed in" unticked, the token is never kept in localStorage', async ({ page }) => {
  await page.goto('v4.7/');
  await page.getByLabel('Stay signed in on this browser').uncheck();
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready['v4.7'](page)).toBeVisible();
  const token = JSON.parse(await page.evaluate(() => sessionStorage.getItem('old-mastodon:v4.7:session'))).token;
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage }))).not.toContain(token);
});
