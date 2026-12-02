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
    await page.goto(page.url().split('#')[0] + '?sign_in');
    await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
    expect(errors).toEqual([]);
  });
}
