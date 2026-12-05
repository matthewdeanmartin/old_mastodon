// Layout on the sign-in screen (v2–v5): Single column / Advanced (multi-column),
// remembered for every version, and changed later in Client settings.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

async function signIn(page, version, layout) {
  await page.goto(`${version}/`);
  if (layout) await page.getByLabel('Layout').selectOption(layout);
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
}
// v2–v4: single column has the navigation panel; multi-column has the drawer.
const single = async page => { await expect(page.locator('.navigation-panel')).toBeVisible(); await expect(page.locator('.drawer')).toHaveCount(0); };

test('version cards launch the chosen layout and share the preference with Client settings', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto('./');
  const card = page.locator('[data-preview="v4.7"]');
  for (const version of ['v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5']) {
    const links = page.locator(`[data-preview="${version}"] .layout-links`);
    await expect(links.getByRole('link', { name: 'Use single-column layout' })).toHaveAttribute('href', `./${version}/?layout=single`);
    await expect(links.getByRole('link', { name: 'Use multi-column layout' })).toHaveAttribute('href', `./${version}/?layout=advanced`);
  }
  await expect(page.locator('[data-preview="v0"], [data-preview="v1"]').locator('.layout-links')).toHaveCount(0);
  await card.getByRole('link', { name: 'Use multi-column layout' }).click();
  await expect(page.getByLabel('Layout')).toHaveValue('advanced');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
  await page.goto('./');
  await card.getByRole('link', { name: 'Use single-column layout' }).click();
  await expect(page.locator('body')).toHaveClass(/layout-single-column/);
  await expect(page).not.toHaveURL(/layout=/);
  await page.goto('settings/');
  await expect(page.getByLabel('Layout')).toHaveValue('single');
  await page.getByLabel('Layout').selectOption('');
  await page.goto('./');
  await card.getByRole('link', { name: 'Open v4.7' }).click();
  await expect(page.locator('body')).toHaveClass(/layout-single-column/);
  await page.goto('settings/');
  await expect(page.getByLabel('Layout')).toHaveValue('');
});

test('each version offers its own original default', async ({ page }) => {
  for (const [version, expected] of [['v2', 'advanced'], ['v4', 'advanced'], ['v4.3', 'single'], ['v5', 'single']]) {
    await page.goto(`${version}/`);
    await expect(page.getByLabel('Layout'), version).toHaveValue(expected);
  }
  await page.goto('v1/');
  await expect(page.getByLabel('Layout')).toHaveCount(0);
});

test('choosing Advanced at sign-in opens 4.7 in the multi-column layout', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, 'v4.7', 'advanced');
  await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
  // The footer switch reads the same saved setting (its link is tucked away in this layout).
  const saved = await page.evaluate(() => Object.entries(localStorage).find(([key]) => key.startsWith('old-mastodon:v4.7:settings:'))?.[1]);
  expect(JSON.parse(saved).pagesAdvancedLayout).toBe(true);
});

test('choosing Single column at sign-in opens v2 single-column, and the choice carries to other versions', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, 'v2', 'single');
  await single(page);
  // Another version (already signed in: one sign-in for the whole site) uses the same choice.
  await page.goto('v3/');
  await single(page);
});

test('Client settings (linked from the footer) changes the layout afterwards, and it sticks', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, 'v4.7', 'single');
  await expect(page.locator('body')).not.toHaveClass(/layout-multiple-columns/);
  await page.locator('.pages-version-links').getByRole('link', { name: 'Client settings' }).click();
  await page.getByLabel('Layout').selectOption('advanced');
  await page.getByRole('link', { name: 'Back to Old Mastodon v4.7' }).click();
  // 4.3+ rebuild into columns when loaded on a timeline (as in smoke.spec.cjs).
  await page.goto(page.url().split('#')[0] + '#/home');
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
});
