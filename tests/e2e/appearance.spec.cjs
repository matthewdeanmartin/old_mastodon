// Appearance: Auto / Dark / Light on every version's sign-in screen
// (site/appearance.js). Each version applies it its own way; 0.1 and 1.6 never
// had a light mode, so theirs is labelled experimental.
const { test, expect } = require('@playwright/test');

const MODES = {
  v0: 'experimental', v1: 'experimental', v2: 'stylesheets', v3: 'stylesheets', v4: 'stylesheets',
  'v4.3': 'stylesheets', 'v4.7': 'tokens', v5: 'tokens',
};
const state = page => page.evaluate(() => ({
  scheme: document.documentElement.dataset.oldMastodonScheme,
  colorScheme: document.documentElement.dataset.colorScheme,
  experimental: document.documentElement.classList.contains('old-mastodon-experimental-light'),
  sheets: Object.fromEntries([...document.querySelectorAll('link[data-color-scheme-sheet]')].map(link => [link.dataset.colorSchemeSheet, link.media])),
}));

for (const [version, mode] of Object.entries(MODES)) {
  test(`${version} switches to light from the sign-in screen and keeps it`, async ({ page }) => {
    await page.goto(`${version}/`);
    await page.getByLabel('Appearance').selectOption('light');
    await page.reload();
    await expect(page.getByLabel('Appearance')).toHaveValue('light');
    const now = await state(page);
    expect(now.scheme).toBe('light');
    if (mode === 'tokens') expect(now.colorScheme).toBe('light');
    if (mode === 'stylesheets') expect(now.sheets).toEqual({ dark: 'not all', light: 'all' });
    expect(now.experimental).toBe(mode === 'experimental');
    // Only versions that never had a light mode carry the warning.
    await expect(page.locator('.old-mastodon-experimental')).toHaveCount(mode === 'experimental' ? 1 : 0);
    if (mode === 'experimental') await expect(page.locator('.old-mastodon-experimental')).toContainText("didn't have a light mode");
  });
}

test('each version starts with its own default: dark for the old ones, auto for 4.7 and 5.0', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  for (const [version, expected] of [['v1', 'dark'], ['v3', 'dark'], ['v4.3', 'dark'], ['v4.7', 'light'], ['v5', 'light']]) {
    await page.goto(`${version}/`);
    expect((await state(page)).scheme, version).toBe(expected);
  }
});

test('Auto follows the system setting, also when it changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('v2/');
  await page.getByLabel('Appearance').selectOption('auto');
  expect((await state(page)).sheets).toEqual({ dark: 'all', light: 'not all' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(async () => (await state(page)).sheets.light).toBe('all');
});

test('the choice carries over to the other versions', async ({ page }) => {
  await page.goto('v4/');
  await page.getByLabel('Appearance').selectOption('light');
  await page.goto('v4.7/');
  expect((await state(page)).colorScheme).toBe('light');
  await page.goto('v1/');
  expect((await state(page)).experimental).toBe(true);
});
