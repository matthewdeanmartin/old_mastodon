const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const headers = { Authorization: 'Bearer mock_token' };

async function signIn(page, version) {
  await page.goto(version + '/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible({ timeout: 10000 });
}

for (const version of ['v3', 'v4']) {
  test(version + ' opens endorsed profiles and familiar followers from its profile header', async ({ page, request }) => {
    const alice = await (await request.get(origin + '/api/v1/accounts/lookup?acct=alice')).json();
    const viewer = await (await request.get(origin + '/api/v1/accounts/verify_credentials', { headers })).json();
    const bob = await (await request.get(origin + '/api/v1/accounts/lookup?acct=bob')).json();
    const aliceHeaders = { Authorization: 'Bearer alice_mock_token' };
    await request.post(origin + '/api/v1/accounts/' + viewer.id + '/endorse', { headers: aliceHeaders });
    const endorsements = origin + '/api/v1/accounts/' + alice.id + '/endorsements';
    const rows = await (await request.get(endorsements, { headers })).json();
    await page.route(url => url.href.startsWith(endorsements), route => {
      if (new URL(route.request().url()).searchParams.has('max_id')) return route.fulfill({ json: [bob] });
      return route.fulfill({ headers: { Link: '<' + endorsements + '?max_id=1>; rel="next"', 'Access-Control-Expose-Headers': 'Link' }, json: rows });
    });
    await page.route(url => url.pathname.endsWith('/familiar_followers'), route =>
      route.fulfill({ json: [{ id: alice.id, accounts: [bob] }] }));
    await signIn(page, version);
    await page.goto(version + '/#/@alice');
    const header = page.locator('.account-timeline__header').last();
    const familiar = header.locator('details').filter({ hasText: 'Followed by' });
    await familiar.locator('summary').press('Enter');
    await expect(familiar.getByRole('link')).toHaveAttribute('href', '#/@bob');
    await header.getByRole('link', { name: 'Featured', exact: true }).click();
    await expect(header.locator('.account .display-name')).toContainText('testuser');
    await header.getByRole('button', { name: 'Load more' }).click();
    await expect(header.locator('.account .display-name')).toHaveCount(2);
    await header.screenshot({ path: test.info().outputPath('classic-profile.png') });
    await header.locator('.account .display-name').first().click();
    await expect(page).toHaveURL(/#\/@testuser$/);
    await expect(header.getByText(/Followed by/)).toHaveCount(0);
  });

  test(version + ' features a hashtag and opens only that account’s tagged posts', async ({ page, request }) => {
    const name = 'classicprofile' + version;
    const viewer = await (await request.get(origin + '/api/v1/accounts/verify_credentials', { headers })).json();
    await request.post(origin + '/api/v1/statuses', { headers, form: { status: 'Profile sample #' + name } });
    await signIn(page, version);
    const tagUrl = version + '/#/tags/' + name;
    await page.goto(tagUrl);
    await page.getByRole('button', { name: 'Feature on profile', exact: true }).click();
    await expect(page.getByRole('button', { name: "Don't feature on profile" })).toHaveAttribute('aria-pressed', 'true');
    await page.goto(version + '/#/@testuser');
    const tag = page.locator('.account-timeline__header').getByRole('link', { name: '#' + name, exact: true });
    const filtered = page.waitForRequest(r => {
      const url = new URL(r.url());
      return url.pathname === '/api/v1/accounts/' + viewer.id + '/statuses' && url.searchParams.get('tagged') === name && !url.searchParams.has('pinned');
    });
    await tag.click();
    await filtered;
    await expect(page).toHaveURL(new RegExp('/tagged/' + name + '$'));
    await expect(page.locator('.column').last().locator('.status').first()).toContainText(name);
    await page.goto(tagUrl);
    await page.getByRole('button', { name: "Don't feature on profile" }).click();
    await expect(page.getByRole('button', { name: 'Feature on profile', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await page.goto(version + '/#/@testuser');
    await expect(page.locator('.account-timeline__header')).toBeVisible();
    await expect(tag).toHaveCount(0);
  });
  test(version + ' respects a hidden Featured tab and unavailable optional endpoints', async ({ page, request }) => {
    const alice = await (await request.get(origin + '/api/v1/accounts/lookup?acct=alice')).json();
    await page.route(url => url.pathname === '/api/v1/accounts/' + alice.id ||
      (url.pathname === '/api/v1/accounts/lookup' && url.searchParams.get('acct') === 'alice'),
      route => route.fulfill({ json: { ...alice, show_featured: false } }));
    let requestedEndorsements = false;
    await page.route(url => url.pathname.endsWith('/endorsements'), route => {
      requestedEndorsements = true;
      return route.fulfill({ json: [] });
    });
    await page.route(url => url.pathname.endsWith('/familiar_followers') || url.pathname.endsWith('/featured_tags'),
      route => route.fulfill({ status: 404, json: { error: 'Unavailable' } }));
    await signIn(page, version);
    await page.goto(version + '/#/@alice/featured');
    await expect(page).toHaveURL(/#\/@alice$/);
    const header = page.locator('.account-timeline__header').last();
    await expect(header.getByRole('link', { name: 'Posts', exact: true })).toBeVisible();
    await expect(header.getByRole('link', { name: 'Featured', exact: true })).toHaveCount(0);
    await expect(header.locator('details, a[rel=tag]')).toHaveCount(0);
    expect(requestedEndorsements).toBe(false);
  });

}
