const { test, expect } = require('@playwright/test');

test('@smoke picker links to the installation guide and keeps the launcher inside the project', async ({ page, request }) => {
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
  const guide = page.getByRole('link', { name: 'Advanced Installation Scenarios' });
  await expect(guide).toBeVisible();
  await expect(guide).toHaveAttribute('href', 'https://github.com/matthewdeanmartin/old_mastodon/blob/main/README.md#installation-options');
});
