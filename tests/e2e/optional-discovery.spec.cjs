const { test, expect } = require('@playwright/test');

const origin = 'http://127.0.0.1:3199';
const paths = ['/api/v2/notifications/policy', '/api/v1/instance/translation_languages'];

for (const version of ['v4.7', 'v5']) {
  test(version + ' treats 404 as unavailable only for optional discovery reads', async ({ page }) => {
    await page.addInitScript(({ version, origin }) => {
      sessionStorage.setItem('old-mastodon:' + version + ':session', JSON.stringify({
        origin, token: 'mock_token', scope: 'read write follow',
      }));
    }, { version, origin });

    for (const status of [404, 503]) {
      for (const path of paths) {
        await page.route(origin + path, route => route.fulfill({
          status, json: { error: 'Discovery ' + path },
        }));
      }
      const responses = paths.map(path => page.waitForResponse(r => r.url() === origin + path && r.status() === status));
      await page.goto(version + '/#/notifications');
      await Promise.all(responses);
      await page.waitForLoadState('networkidle');
      for (const path of paths) {
        const alert = page.locator('.notification-bar').filter({ hasText: 'Discovery ' + path });
        if (status === 404) await expect(alert).toHaveCount(0);
        else await expect(alert).toContainText('503');
      }
      for (const path of paths) await page.unroute(origin + path);
      await page.goto('about:blank');
    }
  });
}
