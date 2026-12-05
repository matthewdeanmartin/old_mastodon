// Quick checks run on every push (`npm run test:smoke`): each version signs in
// against the mock server, renders without page errors and shows a post.
// The full browser suite (`npm run test:e2e`) runs on demand.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

// What each interface shows once it has started.
const ready = {
  v1: page => page.locator('.compose-form textarea').last(),
  v2: page => page.locator('.compose-form textarea').last(),
  v3: page => page.locator('.compose-form textarea').last(),
  v4: page => page.locator('.compose-form textarea').last(),
  'v4.3': page => page.locator('.compose-form textarea').last(),
  'v4.7': page => page.locator('.compose-form textarea').last(),
  v5: page => page.getByRole('heading', { name: 'Old Mastodon', exact: true }),
};

for (const [version, readyLocator] of Object.entries(ready)) {
  test(`@smoke ${version} signs in and shows posts`, async ({ page, request }) => {
    const text = `Smoke post for ${version} ${Date.now()}`;
    await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer mock_token' }, form: { status: text } });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(readyLocator(page)).toBeVisible();
    // 5.0 opens on its onboarding page; its timeline is one link away.
    if (version === 'v5') await page.goto(page.url().split('#')[0] + '#/home');
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

// Mastodon 4.0 and later can be browsed without an account.
for (const version of ['v4', 'v4.3', 'v4.7', 'v5']) {
  test(`@smoke ${version} can be browsed without signing in`, async ({ page, request }) => {
    const text = `Public smoke post for ${version} ${Date.now()}`;
    const post = await (await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: text } })).json();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('request', r => { if (r.headers().authorization) errors.push('sent credentials: ' + r.url()); });
    await page.goto(`${version}/?server=${encodeURIComponent(origin)}`);
    await page.goto(page.url().split('#')[0] + `#/@alice/${post.id}`);
    await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    // Sign-in prompts lead to this site's sign-in screen, never the server's web app.
    await expect(page.locator('a[href*="/auth/sign_in"]')).toHaveCount(0);
    await page.goto(page.url().split('#')[0] + '?sign_in');
    await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

// Signing out through the app's own menu and confirmation dialog (regression:
// the dialog used to close itself under hash routing).
const signOut = {
  'v4.3': async page => {
    await page.locator('.navigation-bar').getByRole('button').last().click();
    await page.getByText('Logout', { exact: true }).click();
  },
  'v4.7': async page => {
    // 4.4+ moved Logout into the navigation panel's "More" menu.
    await page.locator('.navigation-panel').getByRole('button', { name: 'More' }).click();
    await page.getByText('Logout', { exact: true }).click();
  },
  v5: async page => {
    // The account menu button is "Account settings" in the beta, "Account" in 5.0.0.
    await page.getByRole('button', { name: /^Account( settings)?$/ }).first().click();
    await page.getByText('Sign Out', { exact: true }).click();
  },
};
for (const [version, openSignOut] of Object.entries(signOut)) {
  test(`@smoke ${version} signs out from its own menu`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(ready[version](page)).toBeVisible();
    await openSignOut(page);
    const dialog = page.locator('.modal-root');
    await expect(dialog.getByRole('button').last()).toBeVisible();
    await dialog.getByRole('button').last().click();
    await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
    expect(await page.evaluate(version => sessionStorage.getItem(`old-mastodon:${version}:session`), version)).toBeNull();
    expect(errors).toEqual([]);
  });
}

// The layout chosen in Client settings really changes 4.3, 4.7 and 5.0 to
// multi-column (they need the initialPath the server used to send).
for (const version of ['v4.3', 'v4.7', 'v5']) {
  test(`@smoke ${version} switches to the multi-column layout`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(ready[version](page)).toBeVisible();
    await page.goto('settings/?from=' + version);
    await page.getByLabel('Layout').selectOption('advanced');
    await page.goto(version + '/');
    await page.goto(page.url().split('#')[0] + '#/home');
    await page.reload();
    await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
    // 4.3 shows the mascot under the compose column; 5.0 moved it elsewhere.
    if (version === 'v4.3') await expect(page.locator('.drawer__inner__mastodon img')).toBeVisible();
    // 5.0 collapses its menu in multi-column mode; the footer line is inside it.
    const expand = page.getByRole('button', { name: 'Expand Menu' });
    if (await expand.count()) await expand.click();
    await expect(page.locator('.pages-version-links').getByRole('link', { name: 'Client settings' }).first()).toBeAttached();
  });
}

// v0: the reconstructed 2016 interface (React rebuild of the original pages).
test('@smoke v0 signs in, shows the home timeline and posts an update', async ({ page, request }) => {
  const text = `v0 smoke ${Date.now()}`;
  await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer mock_token' }, form: { status: text } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('v0/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.dashboard__current-user__username')).toHaveText('@testuser');
  await expect(page.getByText(text, { exact: true })).toBeVisible();
  // From a profile page, the added link leads back to the home timeline.
  await page.locator('.entry .name').first().click();
  await expect(page.locator('.card h1.name')).toBeVisible();
  await page.locator('.pages-public-nav').getByRole('link', { name: /Home/ }).click();
  // Wait for the timeline: typing during its first render can be overwritten.
  await expect(page.getByText(text, { exact: true })).toBeVisible();
  await page.getByPlaceholder('What are you up to?').fill(`${text} reply from v0`);
  await page.getByRole('button', { name: 'Post update' }).click();
  await expect(page.getByText(`${text} reply from v0`, { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test('@smoke v0 profiles and posts can be browsed without signing in', async ({ page, request }) => {
  const text = `v0 public ${Date.now()}`;
  const post = await (await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: text } })).json();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', r => { if (r.headers().authorization) errors.push('sent credentials: ' + r.url()); });
  await page.goto(`v0/?server=${encodeURIComponent(origin)}`);
  // Guest startup consumes ?server and selects the server's contact profile.
  await expect(page.locator('.card h1.name')).toBeVisible();
  await page.goto(page.url().split('#')[0] + '#/@alice');
  await expect(page.locator('.card h1.name')).toContainText('Alice Example');
  await expect(page.getByText(text, { exact: true })).toBeVisible();
  await page.goto(page.url().split('#')[0] + `#/@alice/${post.id}`);
  await expect(page.locator('.activity-stream-headless').getByText(text, { exact: true })).toBeVisible();
  // Hashtag links open the tag's feed inside v0 rather than the server's page.
  const tagged = `v0 tagged ${Date.now()} #oldmastodon ${origin}/tags/oldmastodon`;
  await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: tagged } });
  await page.goto(page.url().split('#')[0] + '#/@alice');
  await page.locator('.entry .content a', { hasText: '/tags/oldmastodon' }).first().click();
  await expect(page).toHaveURL(/#\/tags\/oldmastodon$/);
  await expect(page.locator('.tag-card h1')).toHaveText('#oldmastodon');
  await expect(page.locator('.activity-stream .entry').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('v0-tag.png') });
  expect(errors).toEqual([]);
});

test('@smoke v0 edits the profile from its 2016 settings page', async ({ page, request }) => {
  const name = `Test User ${Date.now() % 100000}`;
  await page.goto('v0/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await page.getByRole('link', { name: 'Edit profile' }).click();
  await page.getByLabel('Display name').fill(name);
  await page.getByLabel('Note').fill('Edited from the 2016 settings page.');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('status')).toHaveText('Changes saved.');
  await expect(page.locator('.dashboard__current-user__display-name')).toHaveText(name);
  const me = await (await request.get(`${origin}/api/v1/accounts/verify_credentials`, { headers: { Authorization: 'Bearer mock_token' } })).json();
  expect(me.display_name).toBe(name);
  await page.screenshot({ path: test.info().outputPath('v0-settings.png') });
  // Restore the fixture's name for other tests.
  await request.patch(`${origin}/api/v1/accounts/update_credentials`, { headers: { Authorization: 'Bearer mock_token' }, form: { display_name: 'Test User' } });
});
