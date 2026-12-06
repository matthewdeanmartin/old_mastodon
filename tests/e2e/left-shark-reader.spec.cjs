const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

async function useLocalAccount(page) {
  await page.addInitScript(origin => sessionStorage.setItem('old-mastodon:v0:session', JSON.stringify({ origin, token: 'mock_token', scope: 'read write follow' })), origin);
}

test('Left Shark reads an accepted quote behind its warning and withholds revoked content', async ({ page }) => {
  await useLocalAccount(page);
  const account = { id: '2', username: 'alice', acct: 'alice', display_name: 'Alice' };
  const target = { id: '33', account, created_at: '2026-01-01', content: '<p>Quoted text</p>', quote: { state: 'accepted', quoted_status_id: '44' } };
  const parent = { id: '42', account, created_at: '2026-01-01', content: '<p>Comment</p><p class="quote-inline">Inline fallback</p>' };
  await page.route(origin + '/api/v1/timelines/home*', route => route.fulfill({ json: [
    { ...parent, spoiler_text: 'Ending', quote: { state: 'accepted', quoted_status: target } },
    { ...parent, id: '43', quote: { state: 'revoked', quoted_status: { ...target, content: '<p>Revoked body</p>' } } },
  ] }));
  await page.goto('v0/');
  await expect(page.getByText('Ending', { exact: true })).toBeVisible();
  await expect(page.getByText('Quoted text')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.locator('blockquote')).toContainText('Quoted text');
  await expect(page.locator('blockquote a[href$="/statuses/44"]')).toBeVisible();
  await expect(page.getByText('Revoked body')).toHaveCount(0);
  await expect(page.getByText('Inline fallback')).toHaveCount(0);
});

test('Left Shark creates a poll, votes on another account’s poll and follows a hashtag', async ({ page, request }) => {
  await useLocalAccount(page);
  await page.goto('v0/');
  await page.getByPlaceholder('What are you up to?').fill('Pick a season');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await page.getByRole('button', { name: 'Add a poll' }).click();
  await page.getByRole('textbox', { name: 'Option 1' }).fill('Winter');
  await page.getByRole('textbox', { name: 'Option 2' }).fill('Summer');
  await page.getByLabel('Multiple choice').check();
  await page.locator('form.new_status').screenshot({ path: test.info().outputPath('poll-composer.png') });
  const created = page.waitForResponse(r => r.url() === origin + '/api/v1/statuses' && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Post update' }).click();
  const post = await (await created).json();
  expect(post.poll.multiple).toBe(true);
  expect(post.poll.options.map(option => option.title)).toEqual(['Winter', 'Summer']);
  const headers = { Authorization: 'Bearer alice_mock_token' };
  const other = await (await request.post(origin + '/api/v1/statuses', { headers, data: { status: 'Vote here', poll: { options: ['First', 'Second'], expires_in: 3600 } } })).json();
  await page.goto('v0/#/@alice/' + other.id);
  await page.getByRole('radio', { name: 'Second' }).check();
  await page.getByRole('button', { name: 'Vote', exact: true }).click();
  await expect(page.locator('.shark-poll')).toContainText('Second · 1 vote');
  await page.goto('v0/#/tags/leftshark');
  await page.getByRole('button', { name: 'Follow hashtag', exact: true }).click();
  await page.getByRole('button', { name: 'Unfollow hashtag', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Follow hashtag', exact: true })).toHaveAttribute('aria-pressed', 'false');
});

test('Left Shark keeps filters, content warnings and sensitive attachments behind separate controls', async ({ page }) => {
  const account = { id: '1', username: 'alice', acct: 'alice', display_name: 'Alice', avatar: '' };
  const post = { id: '21', account, created_at: '2026-01-01', edited_at: '2026-02-01', content: '<p>Revealed body</p>',
    spoiler_text: 'Story ending', sensitive: true, media_attachments: [{ id: 'm', type: 'image', url: origin + '/picture', description: 'A red sail' }] };
  const filter = (filter_action, context = ['home']) => ({ filter: { id: '7', title: 'Spoilers', context, filter_action } });
  await page.addInitScript(origin => sessionStorage.setItem('old-mastodon:v0:session', JSON.stringify({ origin, token: 'local-test', scope: 'read write follow' })), origin);
  await page.route(origin + '/api/v1/accounts/verify_credentials', route => route.fulfill({ json: account }));
  await page.route(origin + '/api/v1/timelines/home*', route => route.fulfill({ json: [
    { ...post, filtered: [filter('warn')] },
    { ...post, id: '22', reblog: { ...post, content: 'Hidden boost', filtered: [filter('hide')] } },
    { ...post, id: '23', spoiler_text: '', sensitive: false, content: 'Other context', media_attachments: [], filtered: [filter('hide', ['thread'])] },
  ] }));
  await page.goto('v0/');
  await expect(page.getByText('Other context')).toBeVisible();
  await expect(page.locator('.entry')).toHaveCount(2);
  await expect(page.getByText('Story ending')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show anyway' }).click();
  await expect(page.getByText('Revealed body')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('Revealed body')).toBeVisible();
  await expect(page.getByAltText('A red sail')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show sensitive media' }).click();
  await expect(page.getByAltText('A red sail')).toHaveAttribute('src', origin + '/picture');
  await page.getByRole('button', { name: 'Show less' }).click();
  await expect(page.getByAltText('A red sail')).toHaveCount(0);
  await expect(page.locator('time').first()).toHaveAttribute('datetime', post.edited_at);
});

test('Left Shark downloads only the selected translation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('old-mastodon:locale', 'de'));
  const catalogs = [];
  page.on('request', req => { if (req.url().includes('/v0/locales/')) catalogs.push(new URL(req.url()).pathname.split('/').pop()); });
  await page.goto('v0/');
  await expect(page.getByRole('button', { name: /anmelden/i })).toBeVisible();
  expect(catalogs).toEqual(['de.json']);
});

test('Left Shark keeps twenty rendered posts out of the typing path', async ({ page }) => {
  await page.addInitScript(origin => {
    sessionStorage.setItem('old-mastodon:v0:session', JSON.stringify({ origin, token: 'local-test', scope: 'read write follow' }));
    window.postParses = 0;
    const parse = DOMParser.prototype.parseFromString;
    DOMParser.prototype.parseFromString = function (html, type) {
      if (String(html).includes('Timeline sample')) window.postParses++;
      return parse.call(this, html, type);
    };
  }, origin);
  const account = { id: '1', username: 'alice', acct: 'alice', display_name: 'Alice', avatar: '' };
  await page.route(origin + '/api/v1/accounts/verify_credentials', route => {
    return route.fulfill({ json: account });
  });
  await page.route(origin + '/api/v1/timelines/home*', route => route.fulfill({ json: Array.from({ length: 20 }, (_, index) => ({
    id: String(index + 1), account, content: '<p>Timeline sample ' + index + '</p>', created_at: '2026-01-01',
  })) }));
  await page.goto('v0/');
  await expect(page.locator('.entry')).toHaveCount(20);
  const before = await page.evaluate(() => window.postParses);
  expect(before).toBeGreaterThan(0);
  await page.getByRole('textbox', { name: 'What are you up to?' }).pressSequentially('abcdefghij');
  expect(await page.evaluate(() => window.postParses)).toBe(before);
});
