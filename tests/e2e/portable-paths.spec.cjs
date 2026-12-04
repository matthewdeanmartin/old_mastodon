const { test, expect } = require('@playwright/test');
const { once } = require('node:events');
const versions = Object.keys(require('../../sources.json').versions);
const instance = 'http://127.0.0.1:3199';

for (const mount of ['/', '/old_mastodon/', '/tools/social%20clients/archive/']) {
  test.describe('static site at ' + mount, { tag: mount.startsWith('/tools/') ? '@smoke' : [] }, () => {
    let server, site;
    test.beforeAll(async () => {
      const { createStaticServer } = await import('../../scripts/serve.mjs');
      server = createStaticServer(mount).listen(4188, '127.0.0.1');
      await once(server, 'listening');
      site = new URL(mount, 'http://127.0.0.1:' + server.address().port);
    });
    test.afterAll(async () => {
      if (server) await new Promise(resolve => server.close(resolve));
    });

    for (const version of versions) {
      test(version + ' signs in, returns to its directory and loads its timeline', async ({ page, request }) => {
        const missing = [];
        page.on('response', response => {
          if (new URL(response.url()).origin === site.origin && response.status() >= 400) {
            missing.push(response.url());
          }
        });
        const post = 'Portable ' + version + ' ' + Date.now();
        const created = await request.post(instance + '/api/v1/statuses', {
          headers: { Authorization: 'Bearer mock_token' }, form: { status: post + ' 🐘' },
        });
        expect(created.ok()).toBeTruthy();
        const app = new URL(version + '/', site);
        await page.goto(new URL(version, site).href);
        await page.getByLabel('Your Mastodon server').fill(instance);
        await page.getByRole('button', { name: 'Sign in', exact: true }).click();
        await page.getByRole('button', { name: /testuser/i }).click();
        await page.waitForURL(url => url.origin === site.origin && url.pathname === app.pathname);
        if (version === 'v5') {
          await expect(page.getByRole('heading', { name: 'Old Mastodon', exact: true })).toBeVisible();
          await page.goto(app.href + '#/home');
        }
        const text = page.getByText(post, { exact: false }).first();
        await expect(text).toBeVisible();
        for (const emoji of await text.locator('img').all()) {
          await expect.poll(() => emoji.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
        }
        expect(missing).toEqual([]);
      });
    }

    if (mount.startsWith('/tools/')) {
      for (const version of ['v4.3', 'v4.7', 'v5']) {
        test(version + ' loads the guest interaction helper from its own directory', async ({ page, request }) => {
          const created = await request.post(instance + '/api/v1/statuses', {
            headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: 'Guest reply' },
          });
          const post = await created.json();
          const app = new URL(version + '/', site);
          await page.goto(app.href + '?server=' + encodeURIComponent(instance));
          await page.goto(app.href + '#/@alice/' + post.id);
          const helper = page.waitForResponse(new URL('remote-interaction.js', app).href);
          await page.getByRole('button', { name: 'Reply', exact: true }).first().click();
          expect((await helper).ok()).toBeTruthy();
        });
      }
    }
  });
}
