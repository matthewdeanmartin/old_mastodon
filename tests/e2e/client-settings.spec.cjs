// Client settings (site/settings): one page, linked from the landing page, for
// the choices Old Mastodon keeps in the browser. What's chosen there is what
// every version uses.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

const scheme = page => page.evaluate(() => document.documentElement.dataset.oldMastodonScheme);

test('the landing page leads to Client settings, which opens without errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('./');
  const config = page.waitForResponse(response => new URL(response.url()).pathname.endsWith('/old-mastodon.json'));
  await page.getByRole('link', { name: /Client settings/ }).click();
  expect((await config).ok()).toBeTruthy();
  await expect(page.getByRole('heading', { name: 'Client settings', level: 1 })).toBeVisible();
  await expect(page.getByLabel('Appearance')).toHaveValue('');
  await expect(page.getByLabel('Layout')).toHaveValue('');
  await expect(page.getByText('Not signed in')).toBeVisible();
  await expect(page.locator('main')).not.toContainText('null');
  expect(errors).toEqual([]);
});

test('the v3 footer and its client settings both lead back to the picker', async ({ page }) => {
  await page.goto('v3/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  await page.goto('v3/#/getting-started');
  const footer = page.locator('.getting-started .pages-version-links');
  await footer.getByRole('link', { name: 'Other versions' }).click();
  await expect(page.getByRole('heading', { name: 'Pick a version' })).toBeVisible();
  await page.goBack();
  await footer.getByRole('link', { name: 'Client settings' }).click();
  await expect(page.getByRole('link', { name: 'Back to Old Mastodon v3' })).toHaveAttribute('href', '../v3/');
  await page.getByRole('link', { name: 'Choose a different version' }).click();
  await expect(page.getByRole('heading', { name: 'Pick a version' })).toBeVisible();
});

test('appearance and layout chosen there are what the versions use', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('settings/');
  await page.getByLabel('Appearance').selectOption('light');
  await page.getByLabel('Layout').selectOption('advanced');
  await page.goto('v4.7/');
  expect(await scheme(page)).toBe('light');
  await expect(page.getByLabel('Layout')).toHaveValue('advanced');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
  // Back to each version's own default: v2 is dark again.
  await page.goto('settings/');
  await page.getByLabel('Appearance').selectOption('');
  await page.goto('v2/');
  expect(await scheme(page)).toBe('dark');
});

test('it shows who is signed in, links to the server settings, and keeps "Stay signed in"', async ({ page }) => {
  await page.goto('v4.7/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  await page.goto('settings/?from=v4.7');
  await expect(page.getByText('Signed in to 127.0.0.1:3199')).toBeVisible();
  await expect(page.getByRole('link', { name: /Server settings/ })).toHaveAttribute('href', `${origin}/settings/preferences`);
  await expect(page.getByRole('link', { name: 'Back to Old Mastodon v4.7' })).toHaveAttribute('href', '../v4.7/');
  await page.getByLabel('Stay signed in on this browser').uncheck();
  // Still signed in (now for this tab only), and the sign-in screen agrees.
  await page.getByRole('link', { name: 'Back to Old Mastodon v4.7' }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('old-mastodon:signin'))).toBeNull();
  await page.goto('v2/?sign_in');
  await expect(page.getByLabel('Stay signed in on this browser')).not.toBeChecked();
});

test("Mastodon's website settings chosen there reach the versions that read them", async ({ page }) => {
  await page.goto('settings/?from=v4.7');
  // Only 4.7's own settings are listed when you come from 4.7.
  await expect(page.getByLabel('Show confirmation dialog before unfollowing someone')).toHaveCount(0);
  await page.getByLabel('Show confirmation dialog before boosting').selectOption('true');
  await page.getByLabel('Emoji style').selectOption('native');
  await page.goto('v4.7/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  const meta = await page.evaluate(() => JSON.parse(document.getElementById('initial-state').textContent).meta);
  expect(meta.boost_modal).toBe(true);
  expect(meta.emoji_style).toBe('native');
  expect(meta.delete_modal).toBe(true); // Not chosen: the version's own value.
});
