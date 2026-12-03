// Layout on the sign-in screen (v2–v5): Single column / Advanced (multi-column),
// remembered for every version; each version's footer switch still works.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

async function signIn(page, version, layout) {
  await page.goto(`${version}/`);
  if (layout) await page.getByLabel('Layout').selectOption(layout);
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
}
// The footer link names the layout you'd switch *to*.
const footer = page => page.getByRole('button', { name: /^Use (multi|single)-column layout$/ }).first();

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
  await signIn(page, 'v2', 'single');
  await expect(footer(page)).toHaveText('Use multi-column layout');
  // Another version (already signed in: one sign-in for the whole site) uses the same choice.
  await page.goto('v3/');
  await expect(footer(page)).toHaveText('Use multi-column layout');
});

test('the footer switch still changes the layout afterwards, and it sticks', async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await signIn(page, 'v4.7', 'single');
  await expect(page.locator('body')).not.toHaveClass(/layout-multiple-columns/);
  await footer(page).click();
  await expect(footer(page)).toHaveText('Use single-column layout');
  // 4.3+ rebuild into columns when loaded on a timeline (as in smoke.spec.cjs).
  await page.goto(page.url().split('#')[0] + '#/home');
  await page.reload();
  await expect(page.locator('body')).toHaveClass(/layout-multiple-columns/);
});
