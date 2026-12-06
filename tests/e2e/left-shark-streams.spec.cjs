const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const as = token => ({ Authorization: 'Bearer ' + token });

test.beforeEach(async ({ page }) => {
  await page.addInitScript(origin => sessionStorage.setItem('old-mastodon:v0:session',
    JSON.stringify({ origin, token: 'mock_token', scope: 'read write follow' })), origin);
});

test('bookmarks round trip through the post and the left menu using the keyboard', async ({ page, request }) => {
  const post = await (await request.post(origin + '/api/v1/statuses', { headers: as('alice_mock_token'), data: { status: 'A saved harbour view' } })).json();
  await page.goto('v0/#/statuses/' + post.id);
  const save = page.getByRole('button', { name: 'Bookmark', exact: true });
  await save.focus();
  await page.keyboard.press('Space');
  await expect(page.getByRole('button', { name: 'Remove bookmark' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('link', { name: 'Home', exact: true }).click();
  const sidebar = page.locator('.dashboard__sidebar');
  await sidebar.getByRole('link', { name: 'Bookmarks' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Bookmarks' })).toBeFocused();
  await expect(sidebar.getByRole('link', { name: 'Bookmarks' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('region', { name: 'Bookmarks' })).toContainText('A saved harbour view');
  await page.getByRole('button', { name: 'Remove bookmark' }).press('Enter');
  await expect(page.getByText(/don't have any bookmarked posts/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Bookmarks' })).toBeFocused();
  const rows = await (await request.get(origin + '/api/v1/bookmarks', { headers: as('mock_token') })).json();
  expect(rows.some(row => row.id === post.id)).toBe(false);
});

test('notifications show individual events, link the actor and respect notification filters', async ({ page, request }) => {
  const post = await (await request.post(origin + '/api/v1/statuses', { headers: as('mock_token'), data: { status: 'Harbour log' } })).json();
  await request.post(origin + '/api/v1/statuses/' + post.id + '/favourite', { headers: as('bob_mock_token') });
  await page.goto('v0/');
  await page.locator('.dashboard__sidebar').getByRole('link', { name: 'Notifications' }).click();
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeFocused();
  const stream = page.getByRole('region', { name: 'Notifications' });
  const event = stream.locator('.entry').filter({ hasText: 'Harbour log' });
  await expect(event).toContainText(/Bob Example favou?rited your post/);
  await expect(event.getByRole('link', { name: 'Bob Example', exact: true })).toHaveAttribute('href', '#/@bob');
  await expect(stream).toContainText('Harbour log');
  const calls = [];
  await page.route(origin + '/api/v1/notifications?*', async route => {
    const cursor = new URL(route.request().url()).searchParams.get('max_id');
    calls.push(cursor);
    if (calls.length === 1) return route.fulfill({ status: 503, json: {} });
    if (cursor) return route.fulfill({ json: [{ id: '3', type: 'future', fallback: 'A future event' }] });
    await route.fulfill({ headers: { Link: '<' + origin + '/api/v1/notifications?max_id=91>; rel="next"', 'Access-Control-Expose-Headers': 'Link' },
      json: [{ id: '4', type: 'mention', account: post.account, status: { ...post, filtered: [{ filter: { title: 'Quiet hours', filter_action: 'warn', context: ['notifications'] } }] } }] });
  });
  await page.reload();
  await page.getByRole('button', { name: /retry/i }).click();
  await expect(stream).toContainText('Quiet hours');
  await expect(stream.getByText('Harbour log')).toHaveCount(0);
  await page.getByRole('button', { name: 'Show anyway' }).press('Enter');
  await expect(stream).toContainText('Harbour log');
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(stream).toContainText('A future event');
  expect(calls).toEqual([null, null, '91']);
});

test('post reply keeps audience, warning and parent, and restores focus on cancel', async ({ page, request }) => {
  const post = await (await request.post(origin + '/api/v1/statuses', { headers: as('alice_mock_token'), data: {
    status: '@testuser ending', visibility: 'direct', spoiler_text: 'Ending',
  } })).json();
  await page.goto('v0/#/statuses/' + post.id);
  const reply = page.getByRole('button', { name: 'Reply', exact: true });
  await reply.press('Enter');
  const text = page.getByPlaceholder('What are you up to?');
  await expect(text).toBeFocused();
  await expect(text).toHaveValue('@alice ');
  await page.getByRole('button', { name: 'Cancel', exact: true }).press('Enter');
  await expect(reply).toBeFocused();
  await reply.press('Space');
  await expect(page.getByLabel('Content warning')).toHaveValue('Ending');
  await page.getByRole('button', { name: 'More', exact: true }).click();
  await expect(page.getByLabel('Visibility').locator('option')).toHaveCount(1);
  await text.fill('@alice I agree');
  const sent = page.waitForResponse(r => r.url() === origin + '/api/v1/statuses' && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Post update' }).click();
  const saved = await (await sent).json();
  expect(saved).toMatchObject({ in_reply_to_id: post.id, visibility: 'direct', spoiler_text: 'Ending' });
  await expect(page).toHaveURL(new RegExp('/statuses/' + saved.id + '$'));
  await expect(page.locator('.shark-sr-only[role=status]')).toContainText(/published|posted/i);
});

test('profile details stay readable above a busy header and the counters remain links', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route(origin + '/api/v1/accounts/lookup?acct=alice', async route => {
    const account = await (await route.fetch()).json();
    await route.fulfill({ json: { ...account, note: '<p>Harbour photographer. <a href="https://example.org/">Field notes</a></p>',
      avatar_static: account.avatar + '?static=1' } });
  });
  await page.goto('v0/#/@alice');
  const card = page.locator('.card');
  await expect(card.locator('.counter')).toHaveCount(3);
  await expect(card.getByRole('link', { name: 'Field notes' })).toBeVisible();
  await expect.poll(() => card.locator('.avatar img').evaluate(img => img.currentSrc)).toContain('?static=1');
  await card.evaluate(el => { el.style.backgroundImage = 'repeating-conic-gradient(black 0 25%, white 0 50%)'; el.style.backgroundSize = '10px 10px'; });
  for (const mode of ['dark', 'light']) {
    await page.evaluate(mode => window.oldMastodonAppearance.set(mode), mode);
    await expect(card.locator('.details')).toHaveCSS('background-color', 'rgb(40, 44, 55)');
    await expect(card.locator('.bio')).toHaveCSS('color', 'rgb(217, 225, 232)');
    await card.screenshot({ path: test.info().outputPath('profile-details-' + mode + '.png') });
  }
  await card.getByRole('link', { name: /followers/i }).click();
  await expect(page).toHaveURL(/@alice\/followers$/);
});

test('composer keeps its original focus underline and question marks remain typeable', async ({ page }) => {
  await page.goto('v0/');
  const compose = page.getByPlaceholder('What are you up to?');
  await expect(compose).toBeFocused();
  await expect(compose).toHaveCSS('outline-style', 'none');
  await expect(compose).toHaveCSS('border-bottom-color', 'rgb(43, 144, 217)');
  await compose.pressSequentially('Coffee?');
  await expect(compose).toHaveValue('Coffee?');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await compose.press('Escape');
  await page.keyboard.press('?');
  const help = page.getByRole('dialog', { name: 'Keyboard shortcuts' });
  await expect(help).toBeVisible();
  await expect(help).toContainText('Focus compose textarea');
  await page.keyboard.press('Escape');
  await expect(help).toHaveCount(0);
  await page.keyboard.press('n');
  await expect(compose).toBeFocused();
  await expect(compose).toHaveValue('Coffee?');

  await page.getByRole('link', { name: 'Bookmarks', exact: true }).click();
  const trigger = page.getByRole('button', { name: 'Keyboard shortcuts' });
  await trigger.click();
  await expect(help).toBeVisible();
  await expect(help).not.toContainText('Focus compose textarea');
  await help.getByRole('button', { name: 'Close' }).click();
  await expect(trigger).toBeFocused();
});

test('profile keyboard navigation opens a post and jumps to the favourites stream', async ({ page, request }) => {
  const headers = as('alice_mock_token');
  for (const status of ['First keyboard post', 'Second keyboard post']) {
    await request.post(origin + '/api/v1/statuses', { headers, data: { status } });
  }
  await page.goto('v0/#/@alice');
  const times = page.locator('.activity-stream > .entry a.time');
  await expect(times.first()).toBeVisible();
  await page.keyboard.press('?');
  const help = page.getByRole('dialog');
  await expect(help).toContainText('Move down in the list');
  const close = help.getByRole('button', { name: 'Close' });
  await expect(close).toHaveCSS('background-color', 'rgb(43, 144, 217)');
  await close.press('Enter');
  await page.keyboard.press('j');
  await expect(times.first()).toBeFocused();
  await page.keyboard.press('j');
  await expect(times.nth(1)).toBeFocused();
  await page.keyboard.press('k');
  await expect(times.first()).toBeFocused();
  await page.keyboard.press('Enter');
  const entry = page.locator('.entry-center');
  await expect(entry).toContainText('Second keyboard post');
  await entry.getByRole('button', { name: 'Favourite', exact: true }).click();
  await expect(entry.getByRole('button', { name: 'Remove favourite' })).toBeVisible();
  await page.keyboard.press('g');
  await page.keyboard.press('f');
  const stream = page.getByRole('region', { name: 'Favorites' });
  const row = stream.locator('.entry').filter({ hasText: 'Second keyboard post' });
  await expect(row).toBeVisible();
  await row.getByRole('button', { name: 'Remove favourite' }).click();
  await expect(row).toHaveCount(0);
  await page.reload();
  await expect(stream).toBeVisible();
  await expect(stream).not.toContainText('Second keyboard post');
});

test('left menu lists the first twenty followed hashtags and opens their feeds', async ({ page }) => {
  const names = Array.from({ length: 22 }, (_, i) => 'harbour' + (i + 1));
  let reads = 0;
  await page.route(origin + '/api/v1/followed_tags*', route => {
    reads++;
    expect(new URL(route.request().url()).searchParams.get('limit')).toBe('20');
    return route.fulfill({ json: names.map(name => ({ name })) });
  });
  await page.goto('v0/');
  const sidebar = page.locator('.dashboard__sidebar');
  const tags = sidebar.getByRole('button', { name: 'Followed hashtags' });
  await expect(tags).toBeVisible();
  expect(reads).toBe(0);
  await tags.click();
  const links = sidebar.locator('.shark-followed-tags a');
  await expect(links).toHaveCount(20);
  await expect(links.last()).toHaveText('#harbour20');
  expect(await sidebar.getByRole('link', { name: 'Authorized apps' }).evaluate(link =>
    !!link.closest('li').previousElementSibling.querySelector('.shark-followed-tags a'))).toBe(true);
  await links.first().click();
  await expect(page).toHaveURL(/\/tags\/harbour1$/);
  await expect(page.getByRole('heading', { name: '#harbour1' })).toBeVisible();
});

test('five feeds use existing lists, public timelines and trending pagination', async ({ page, request }) => {
  const headers = as('mock_token');
  const alice = await (await request.get(origin + '/api/v1/accounts/lookup?acct=alice')).json();
  const list = await (await request.post(origin + '/api/v1/lists', { headers, data: { title: 'Harbour crew' } })).json();
  expect((await request.post(origin + '/api/v1/lists/' + list.id + '/accounts', { headers, data: { account_ids: [alice.id] } })).ok()).toBe(true);
  const post = await (await request.post(origin + '/api/v1/statuses', { headers: as('alice_mock_token'),
    data: { status: 'First ferry on the list', visibility: 'public' } })).json();
  await request.post(origin + '/api/v1/statuses/' + post.id + '/favourite', { headers });
  await page.goto('v0/');
  const sidebar = page.locator('.dashboard__sidebar');
  await sidebar.getByRole('button', { name: 'Lists', exact: true }).click();
  await sidebar.getByRole('link', { name: 'Harbour crew' }).click();
  await expect(page.getByRole('region', { name: 'Harbour crew' })).toContainText('First ferry on the list');
  for (const [label, local] of [['Local timeline', true], ['Federated timeline', false]]) {
    const load = page.waitForRequest(r => r.url().includes('/api/v1/timelines/public?'));
    await sidebar.getByRole('link', { name: label }).click();
    expect(new URL((await load).url()).searchParams.has('local')).toBe(local);
    await expect(page.getByRole('region', { name: label })).toContainText('First ferry on the list');
  }
  await sidebar.getByRole('link', { name: 'Trending', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Trending' })).toContainText('First ferry on the list');
  await page.route(origin + '/api/v1/trends/statuses?*', route => {
    const offset = Number(new URL(route.request().url()).searchParams.get('offset'));
    return route.fulfill({ json: Array.from({ length: offset ? 1 : 21 }, (_, i) => ({
      ...post, id: String(i + offset), content: '<p>Rank ' + (i + offset + 1) + '</p>',
    })) });
  });
  await page.reload();
  await expect(page.getByText('Rank 20', { exact: true })).toBeVisible();
  await expect(page.getByText('Rank 21', { exact: true })).toHaveCount(0);
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page.getByText('Rank 21', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Next' })).toHaveCount(0);
});

test('five feeds keep private conversations separate and persist read state', async ({ page, request }) => {
  const post = await (await request.post(origin + '/api/v1/statuses', { headers: as('bob_mock_token'), data: {
    status: '@testuser Private harbour meeting', visibility: 'direct', spoiler_text: 'Meeting',
  } })).json();
  await page.goto('v0/');
  await page.locator('.dashboard__sidebar').getByRole('link', { name: 'Private mentions' }).click();
  const row = page.getByRole('region', { name: 'Private mentions' }).locator('.entry').filter({ hasText: 'Meeting' }).first();
  await expect(row).toContainText('@bob');
  await expect(row).not.toContainText('Private harbour meeting');
  await row.getByRole('button', { name: 'Mark as read' }).click();
  await expect(row.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
  await page.reload();
  await expect(row).toBeVisible();
  await expect(row.getByRole('button', { name: 'Mark as read' })).toHaveCount(0);
  await row.getByRole('button', { name: 'Show more' }).click();
  await expect(row).toContainText('Private harbour meeting');
  await row.locator('a.time').click();
  await expect(page).toHaveURL(new RegExp('/' + post.id + '$'));
});
