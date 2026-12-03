const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const as = token => ({ Authorization: `Bearer ${token}` });

// Where each version is shown: Explore exists from v3 on; v1 and v2 show home.
const views = { v0: '', v1: '', v2: '', v3: '#/explore', v4: '#/explore', 'v4.3': '#/explore', 'v4.7': '#/explore', v5: '#/explore' };
const posts = [
  ['alice_mock_token', 'Morning walk by the harbour. The fog is lifting and the ferries are running again. #photography #morning'],
  ['bob_mock_token', 'Finally finished the bookshelf. Three weekends, one bent nail, zero regrets. #woodworking'],
  ['alice_mock_token', 'Reading list for the long weekend: two mysteries and a cookbook I will mostly look at. #books'],
  ['bob_mock_token', 'Tried the new bakery on the corner. The cardamom buns are worth the queue. #food'],
  ['alice_mock_token', 'Reminder that the community garden swap is on Saturday. Bring seeds, take seeds. #gardening #community'],
  ['bob_mock_token', 'Small win: fixed the squeaky door without watching a single video. #morning'],
];

test.beforeAll(async ({ request }) => {
  for (const name of ['alice', 'bob']) {
    const account = await (await request.get(`${origin}/api/v1/accounts/lookup?acct=${name}`)).json();
    await request.post(`${origin}/api/v1/accounts/${account.id}/follow`, { headers: as('mock_token') });
  }
  for (const [token, status] of posts) {
    const created = await (await request.post(`${origin}/api/v1/statuses`, { headers: as(token), form: { status } })).json();
    await request.post(`${origin}/api/v1/statuses/${created.id}/favourite`, { headers: as('mock_token') });
  }
});

for (const [version, view] of Object.entries(views)) {
  test(`capture ${version}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(version + '/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await page.waitForLoadState('networkidle');
    if (view) {
      await page.goto(page.url().split('#')[0] + view);
      await page.waitForLoadState('networkidle');
    }
    await expect(page.getByText('cardamom buns', { exact: false }).first()).toBeVisible({ timeout: 15000 });
    await page.waitForTimeout(1500); // let images and fonts settle
    await page.screenshot({ path: `site/previews/${version}.jpg`, type: 'jpeg', quality: 72 });
  });
}
