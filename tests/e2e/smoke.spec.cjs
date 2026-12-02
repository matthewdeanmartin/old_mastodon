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
for (const version of ['v4', 'v4.3', 'v5']) {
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
  v5: async page => {
    await page.getByRole('button', { name: 'Account settings' }).click();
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

// The local layout switch really changes 4.3 and 5.0 to multi-column (they
// need the initialPath the server used to send), and the mascot then appears.
for (const version of ['v4.3', 'v5']) {
  test(`@smoke ${version} switches to the multi-column layout`, async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(ready[version](page)).toBeVisible();
    await page.getByRole('button', { name: 'Use multi-column layout' }).first().click();
    await page.goto(page.url().split('#')[0] + '#/home');
    await page.reload();
    await expect(page.locator('.drawer__inner__mastodon img')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Use single-column layout' }).first()).toBeAttached();
  });
}
