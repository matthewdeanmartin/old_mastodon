// Mastodon 4.7 features that 4.3 lacks: quote posts, collections and the
// profile's Featured tab, each against mastodon_mock.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const auth = token => ({ headers: { Authorization: `Bearer ${token}` } });

async function signIn(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('v4.7/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  return errors;
}
const go = (page, route) => page.goto(page.url().split('#')[0] + `#${route}`);
// The mock omits `quote_approval` (Mastodon 4.5+), which tells the app whether
// the signed-in user may quote a post; real servers send it.
async function allowQuotes(page) {
  await page.route(url => url.origin === origin && /^\/api\/v1\/(statuses|timelines|accounts)\//.test(url.pathname), async route => {
    const response = await route.fetch();
    const addApproval = status => status && typeof status === 'object' && 'content' in status
      ? { ...status, quote_approval: status.quote_approval || { automatic: ['public'], manual: [], current_user: 'automatic' }, reblog: addApproval(status.reblog) }
      : status;
    let body = await response.text();
    try { const json = JSON.parse(body); body = JSON.stringify(Array.isArray(json) ? json.map(addApproval) : addApproval(json)); } catch { /* not JSON */ }
    await route.fulfill({ response, body });
  });
}
const lookup = async (request, acct) => (await request.get(`${origin}/api/v1/accounts/lookup?acct=${acct}`)).json();

test('v4.7 quotes a post and shows quoted posts', async ({ page, request }) => {
  const text = `Quotable ${Date.now()}`;
  const original = await (await request.post(`${origin}/api/v1/statuses`, { ...auth('alice_mock_token'), form: { status: text } })).json();
  await allowQuotes(page);
  const errors = await signIn(page);
  await go(page, `/@alice/${original.id}`);
  const detail = page.locator('.detailed-status__wrapper').first();
  await expect(detail.getByText(text, { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Boost or quote' }).first().click();
  await page.getByRole('button', { name: 'Quote', exact: true }).click();
  const reply = `Quoting it ${Date.now()}`;
  await page.locator('.compose-form textarea').last().fill(reply);
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  // The new post carries the quote on the server and in the timeline.
  await expect.poll(async () => {
    const statuses = await (await request.get(`${origin}/api/v1/timelines/home?limit=40`, auth('mock_token'))).json();
    return statuses.find(status => status.content.includes(reply))?.quote?.quoted_status?.id;
  }).toBe(original.id);
  // Reload so the timeline is fetched fresh (the mock cannot stream to 4.7).
  await go(page, '/home');
  await page.reload();
  const posted = page.locator('.status', { hasText: reply }).first();
  await expect(posted.getByText(text, { exact: true })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('v4.7-quote.png') });
  expect(errors).toEqual([]);
});

test('v4.7 shows collections and the Featured tab on profiles', async ({ page, request }) => {
  const alice = await lookup(request, 'alice');
  const name = `Old friends ${Date.now() % 100000}`;
  // Only discoverable accounts can be put in collections.
  await request.patch(`${origin}/api/v1/accounts/update_credentials`, { ...auth('alice_mock_token'), form: { discoverable: 'true' } });
  await request.post(`${origin}/api/v1/accounts/${alice.id}/follow`, auth('mock_token'));
  await request.post(`${origin}/api/v1/accounts/${alice.id}/endorse`, auth('mock_token'));
  const created = await request.post(`${origin}/api/v1/collections`, { ...auth('mock_token'), data: { name, description: 'People from the old days', account_ids: [alice.id] } });
  expect(created.ok(), await created.text()).toBeTruthy();
  const errors = await signIn(page);
  await go(page, '/@testuser/featured');
  await expect(page.getByText('Alice Example').first()).toBeVisible();
  // The relationship loads, so the card's button reads Unfollow (testuser follows alice).
  await expect(page.getByRole('button', { name: 'Unfollow' }).first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('v4.7-featured.png') });
  await go(page, '/@testuser/collections');
  await page.getByText(name).first().click();
  await expect(page.getByText('Alice Example').first()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('v4.7-collection.png') });
  expect(errors).toEqual([]);
});
