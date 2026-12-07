const { test, expect } = require('@playwright/test');

const origin = 'http://127.0.0.1:3199';

async function signIn(page) {
  await page.goto('v4.7/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
}

test('v4.7 renders a tagged post when GoToSocial returns empty history', async ({ page, request }) => {
  const tag = 'gtscompat';
  const text = 'A post with #' + tag;
  const response = await request.post(origin + '/api/v1/statuses', {
    headers: { Authorization: 'Bearer mock_token' },
    form: { status: text },
  });
  expect(response.ok()).toBe(true);
  const post = await response.json();
  await page.route(origin + '/api/v1/tags/' + tag, route => route.fulfill({
    json: { name: tag, url: origin + '/tags/' + tag, history: [], following: false },
  }));
  await page.route('**/api/v1/timelines/tag/gtscompat*', route => route.fulfill({ json: [post] }));
  await signIn(page);
  await page.goto('v4.7/#/tags/' + tag);
  await expect(page.getByRole('heading', { name: '#' + tag, exact: true })).toBeVisible();
  await expect(page.locator('.column').filter({ has: page.locator('.hashtag-header') }).locator('.status').filter({ hasText: text })).toBeVisible();
  await expect(page.locator('.hashtag-header')).not.toContainText('today');
});

test('v4.7 inserts a custom emoji without an ETag before and after reload', async ({ page, baseURL }) => {
  const shortcode = 'gtsprobe';
  const image = new URL('v4/images/void.png', baseURL).href;
  let releaseEmoji;
  const pickerOpened = new Promise(resolve => { releaseEmoji = resolve; });
  await page.route(origin + '/api/v1/custom_emojis', async route => {
    await pickerOpened;
    await route.fulfill({ json: [{ shortcode, url: image, static_url: image, visible_in_picker: true }] });
  });
  await signIn(page);
  const picker = page.getByRole('button', { name: 'Insert emoji' }).first();
  const emoji = page.getByRole('button', { name: shortcode, exact: true }).first();
  const composer = page.locator('.compose-form textarea').last();
  await picker.click();
  releaseEmoji();
  await emoji.click();
  await expect(composer).toHaveValue(/:gtsprobe:/);
  await composer.fill('');
  await page.reload();
  await picker.click();
  await emoji.click();
  await expect(composer).toHaveValue(/:gtsprobe:/);
});
