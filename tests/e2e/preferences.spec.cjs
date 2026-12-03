// Each interface applies the account's own preferences from GET
// /api/v1/preferences. Mastodon has no API to change them, so the test answers
// that request itself.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

const ready = {
  v1: page => page.locator('.compose-form textarea').last(),
  v2: page => page.locator('.compose-form textarea').last(),
  v3: page => page.locator('.compose-form textarea').last(),
  v4: page => page.locator('.compose-form textarea').last(),
  'v4.3': page => page.locator('.compose-form textarea').last(),
  'v4.7': page => page.locator('.compose-form textarea').last(),
  v5: page => page.getByRole('heading', { name: 'Old Mastodon', exact: true }),
};

async function signIn(page, version, preferences) {
  const requested = [];
  await page.route(url => url.origin === origin && url.pathname === '/api/v1/preferences', route => {
    requested.push(route.request().headers().authorization);
    return route.fulfill({ json: preferences });
  });
  await page.goto(version + '/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(ready[version](page)).toBeVisible();
  return requested;
}

// 1.6 had no "expand content warnings" setting; v2 onwards read it.
for (const version of ['v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5']) {
  test(`${version} opens content warnings when the account says to expand them`, async ({ page, request }) => {
    const hidden = `Behind the warning ${version} ${Date.now()}`;
    const post = await (await request.post(`${origin}/api/v1/statuses`, {
      headers: { Authorization: 'Bearer mock_token' },
      form: { status: hidden, spoiler_text: `Spoiler ${version}` },
    })).json();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const requested = await signIn(page, version, { 'reading:expand:spoilers': true, 'reading:expand:media': 'default', 'reading:autoplay:gifs': false });
    expect(requested[0]).toMatch(/^Bearer ./);
    await page.goto(page.url().split('#')[0] + `#/@testuser/${post.id}`);
    await expect(page.getByText(`Spoiler ${version}`).first()).toBeVisible();
    await expect(page.getByText(hidden, { exact: true }).first()).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('v4.7 keeps content warnings closed by default', async ({ page, request }) => {
  const hidden = `Still hidden ${Date.now()}`;
  const post = await (await request.post(`${origin}/api/v1/statuses`, {
    headers: { Authorization: 'Bearer mock_token' },
    form: { status: hidden, spoiler_text: 'Closed spoiler' },
  })).json();
  await signIn(page, 'v4.7', { 'reading:expand:spoilers': false });
  await page.goto(page.url().split('#')[0] + `#/@testuser/${post.id}`);
  await expect(page.getByText('Closed spoiler').first()).toBeVisible();
  await expect(page.getByText(hidden, { exact: true }).first()).toBeHidden();
});

// The default visibility comes from the preferences on every version.
for (const version of ['v1', 'v2', 'v3', 'v4']) {
  test(`${version} posts with the account's default visibility`, async ({ page, request }) => {
    await signIn(page, version, { 'posting:default:visibility': 'unlisted' });
    const text = `Unlisted by default ${version} ${Date.now()}`;
    await ready[version](page).fill(text);
    await ready[version](page).press('Control+Enter');
    await expect.poll(async () => {
      const statuses = await (await request.get(`${origin}/api/v1/accounts/verify_credentials`, { headers: { Authorization: 'Bearer mock_token' } })).json();
      const list = await (await request.get(`${origin}/api/v1/accounts/${statuses.id}/statuses?limit=20`, { headers: { Authorization: 'Bearer mock_token' } })).json();
      return list.find(status => status.content.includes(text))?.visibility;
    }).toBe('unlisted');
  });
}
