// Quick checks run on every push (`npm run test:smoke`): each version signs in
// against the mock server and its own interface renders without page errors.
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
  test(`@smoke ${version} signs in and starts`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(readyLocator(page)).toBeVisible();
    expect(errors).toEqual([]);
  });
}
