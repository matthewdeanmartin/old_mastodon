const { test, expect } = require('@playwright/test');

test('@smoke picker offers installation and keeps the launcher inside the project', async ({ page, request }) => {
  await page.goto('./');
  const manifestURL = await page.locator('link[rel=manifest]').evaluate(link => link.href);
  const manifest = await (await request.get(manifestURL)).json();
  for (const key of ['id', 'scope', 'start_url']) {
    expect(new URL(manifest[key], manifestURL).href).toBe(page.url());
  }
  for (const icon of manifest.icons) {
    const response = await request.get(new URL(icon.src, manifestURL).href);
    expect(response.ok()).toBeTruthy();
    expect(response.headers()['content-type']).toBe('image/png');
  }
  await page.evaluate(() => {
    const event = new Event('beforeinstallprompt', { cancelable: true });
    event.prompt = () => { window.installPromptShown = true; };
    window.dispatchEvent(event);
  });
  await page.getByRole('button', { name: 'Install Old Mastodon' }).click();
  expect(await page.evaluate(() => window.installPromptShown)).toBe(true);
  await expect(page.locator('#install-help')).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await expect(page.locator('#install-app')).toBeHidden();
});
