const { test, expect } = require('@playwright/test');
const axe = require('axe-core');
const { readFileSync } = require('node:fs');
const { versions } = require('../../sources.json');
const [pickers, comparisons, ...guides] = JSON.parse(readFileSync('dist/public-pages.json', 'utf8'));
const rules = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa', 'best-practice'];

async function audit(page, scope) {
  await page.evaluate(axe.source);
  const issues = await page.evaluate(async ({ scope, rules }) => {
    const root = scope ? document.querySelector(scope) : document;
    if (!root) throw new Error('Missing accessibility audit scope: ' + scope);
    const result = await window.axe.run(root, { runOnly: { type: 'tag', values: rules } });
    return result.violations.map(({ id, nodes }) => ({ id, failures: nodes.map(({ target, failureSummary }) => ({ target, failureSummary })) }));
  }, { scope, rules });
  expect(issues, page.url()).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth), 'horizontal overflow at ' + page.url())
    .toBeLessThanOrEqual(await page.evaluate(() => innerWidth));
}

test.use({ viewport: { width: 320, height: 720 } });

for (const [locale, picker] of Object.entries(pickers)) {
  test('picker and comparison in ' + locale, async ({ page }) => {
    for (const path of [picker, comparisons[locale]]) {
      const response = await page.goto(path || './');
      expect(response.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', locale);
      await page.locator('#picker-languages summary').click();
      await audit(page);
    }
  });
}

for (const path of [...guides.map(group => group.en), 'agpl-3.0/']) {
  test('public document ' + path, async ({ page }) => {
    const response = await page.goto(path);
    expect(response.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await audit(page);
  });
}

test('a deep missing address serves the elephant and a working route home', async ({ page, baseURL }) => {
  const response = await page.goto('missing/deep/bookmark');
  expect(response.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  expect(await page.locator('.mascot').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  await audit(page);
  await page.getByRole('link', { name: 'Choose a Mastodon interface' }).click();
  await expect(page).toHaveURL(baseURL);
});

test('skip navigation, preview dismissal and language disclosure from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('./');
  const skip = page.locator('.skip-link');
  await page.keyboard.press('Tab');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('#versions')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#version-v0')).toBeFocused();
  await expect(page.locator('.preview')).toHaveClass(/open/);
  await page.keyboard.press('Escape');
  await expect(page.locator('.preview')).not.toHaveClass(/open/);
  await expect(page.locator('#version-v0')).toBeFocused();
  const disclosure = page.locator('#picker-languages');
  await disclosure.locator('summary').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(disclosure.getByRole('link').first()).toBeFocused();
});

test('settings controls expose their hints and announce import errors', async ({ page }) => {
  await page.route('**/old-mastodon.json', route => route.fulfill({ json: { hosted: false, remote_storage: true } }));
  await page.goto('settings/');
  const address = page.getByRole('textbox', { name: /Storage address/ });
  await address.fill('invalid');
  await page.getByRole('button', { name: 'Connect storage' }).click();
  await expect(address).toBeFocused();
  await expect(address).toHaveAttribute('aria-invalid', 'true');
  await expect(address).toHaveAccessibleDescription(/user@provider/);
  for (const group of await page.locator('.setting-group').all()) {
    await expect(group.getByRole('combobox')).toHaveAccessibleDescription(await group.locator('.hint').innerText());
  }
  await page.getByLabel('Import settings file').setInputFiles({
    name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{}'),
  });
  await expect(page.getByRole('status').filter({ hasText: 'Could not import' })).toBeVisible();
  await audit(page);
});

test('preview stays open under the pointer and respects reduced motion', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await page.goto('./');
  const card = page.locator('#version-v0');
  const preview = page.locator('.preview');
  await card.hover();
  await expect(preview).toBeVisible();
  await preview.hover();
  await expect(preview).toHaveClass(/open/);
  await expect(preview).toHaveCSS('transition-duration', '0s');
  await page.keyboard.press('Escape');
  await expect(preview).toBeHidden();
});

test('sign-in return message before navigation', async ({ page }) => {
  await page.route('**/return-to-client.js', route => route.abort());
  await page.goto('signed-in/');
  await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
  await audit(page);
});

for (const version of Object.keys(versions)) {
  test(version + ' signed-out shell in both themes', async ({ page }) => {
    await page.goto(version + '/');
    const login = page.getByRole('main');
    await expect(login.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    for (const mode of ['dark', 'light']) {
      await login.locator('.old-mastodon-appearance select').first().selectOption(mode);
      // A fresh load uses the saved theme from first paint, outside the color transition.
      await page.reload();
      await expect(login.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-old-mastodon-scheme', mode);
      await audit(page, 'main');
    }
  });
}

test('update recovery actions work from the keyboard', async ({ page }) => {
  await page.route('**/v3/app.js', route => route.fulfill({ status: 404, body: '' }));
  await page.goto('v3/');
  const notice = page.locator('.old-mastodon-update');
  const retry = notice.getByRole('button', { name: 'Reload' });
  await expect(retry).toBeVisible();
  await audit(page, '.old-mastodon-update');
  await retry.focus();
  await page.keyboard.press('Tab');
  await expect(notice.getByRole('button', { name: 'Dismiss' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(notice).toHaveCount(0);
});
