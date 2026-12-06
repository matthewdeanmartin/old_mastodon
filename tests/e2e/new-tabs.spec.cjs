const { test, expect } = require('@playwright/test');

const origin = 'http://127.0.0.1:3199';

async function signIn(page, version, token = 'mock_token') {
  await page.goto(version + '/');
  await page.evaluate(([origin, token]) => localStorage.setItem('old-mastodon:signin', JSON.stringify({
    origin, token, scope: 'read write follow',
  })), [origin, token]);
  await page.reload();
}

// A sign-in kept in this tab only (not shared through localStorage).
async function signInTab(page, version, token) {
  await page.goto(version + '/');
  // Let the page finish adopting any site-wide sign-in first, or it can
  // overwrite the tab-only session written below.
  await page.waitForLoadState('networkidle');
  await page.evaluate(([key, origin, token]) => sessionStorage.setItem(key, JSON.stringify({
    origin, token, scope: 'read write follow',
  })), ['old-mastodon:' + version + ':session', origin, token]);
  await page.reload();
}

const sessionOf = (page, version) => page.evaluate(key => JSON.parse(sessionStorage.getItem(key) || 'null'), 'old-mastodon:' + version + ':session');

for (const version of ['v0', 'v3', 'v4', 'v4.7', 'v5']) {
  test(version + ' opens the selected post in a separate client tab', async ({ page, context, request }) => {
    const content = 'Tab navigation ' + version;
    const response = await request.post(origin + '/api/v1/statuses', {
      headers: { Authorization: 'Bearer mock_token' }, form: { status: content },
    });
    expect(response.ok()).toBeTruthy();
    const post = await response.json();
    await signIn(page, version);
    const body = page.getByText(content, { exact: true }).first();
    await expect(body).toBeVisible();
    const original = page.url();
    const popup = context.waitForEvent('page');
    if (version === 'v0') {
      await page.locator('.entry').filter({ hasText: content }).first().locator('a.time').click({ button: 'middle' });
    } else {
      await body.click({ modifiers: ['Control'] });
    }
    const thread = await popup;
    await expect(thread).toHaveURL(url => url.pathname === new URL(original).pathname && url.hash.endsWith('/' + post.id));
    await expect(thread.getByText(content, { exact: true }).first()).toBeVisible();
    expect(page.url()).toBe(original);
  });
}

test('signing out closes that account in other tabs and leaves other accounts signed in', async ({ page, context }) => {
  await signIn(page, 'v3', 'bob_mock_token');
  await expect.poll(async () => (await sessionOf(page, 'v3'))?.accountId).toBeTruthy();
  const second = await context.newPage();
  await second.goto('v4.7/');
  await expect.poll(async () => (await sessionOf(second, 'v4.7'))?.accountId).toBeTruthy();
  const away = await context.newPage();
  await away.goto('v4/');
  await expect.poll(async () => (await sessionOf(away, 'v4'))?.accountId).toBeTruthy();
  await away.goto('about:blank');
  const alice = await context.newPage();
  await signInTab(alice, 'v4.7', 'alice_mock_token');
  await expect.poll(async () => (await sessionOf(alice, 'v4.7'))?.accountId).toBeTruthy();

  await page.goto('v3/#/getting-started');
  await page.getByRole('link', { name: 'Logout', exact: true }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(second.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await sessionOf(second, 'v4.7')).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('old-mastodon:signin'))).toBeNull();
  await away.goto('v4/');
  await expect(away.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await sessionOf(away, 'v4')).toBeNull();

  // Alice's tab heard the same sign-out and kept her session.
  await alice.reload();
  await expect.poll(async () => (await sessionOf(alice, 'v4.7'))?.token).toBe('alice_mock_token');
  await expect(alice.getByRole('button', { name: 'Sign in', exact: true })).toHaveCount(0);
});

test('a guest can middle-click a post and keep the selected server', async ({ page, context, request }) => {
  const content = 'Guest thread opened in another tab';
  const response = await request.post(origin + '/api/v1/statuses', {
    headers: { Authorization: 'Bearer mock_token' }, form: { status: content, visibility: 'public' },
  });
  const post = await response.json();
  await page.goto('v4.7/?server=' + encodeURIComponent(origin) + '#/public/local');
  const body = page.getByText(content, { exact: true }).first();
  await expect(body).toBeVisible();
  const [thread] = await Promise.all([
    context.waitForEvent('page'),
    body.click({ button: 'middle' }),
  ]);
  await expect(thread).toHaveURL(url => url.searchParams.get('server') === origin && url.hash.endsWith('/' + post.id));
  await expect(thread.getByText(content, { exact: true }).first()).toBeVisible();
});

test('a tab-only sign-in returns to the requested thread after authorization', async ({ page, request }) => {
  const content = 'Thread requested before sign-in';
  const response = await request.post(origin + '/api/v1/statuses', {
    headers: { Authorization: 'Bearer mock_token' }, form: { status: content },
  });
  const post = await response.json();
  const hash = '#/@' + post.account.acct + '/' + post.id;
  await page.goto('v4.7/' + hash);
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('checkbox', { name: /stay signed in/i }).uncheck();
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page).toHaveURL(url => url.hash === hash);
  await expect(page.getByText(content, { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('old-mastodon:signin'))).toBeNull();
});
