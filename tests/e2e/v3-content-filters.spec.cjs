const { test, expect } = require('@playwright/test');

test('v3 applies a server status filter to the focused post in a thread', async ({ page, request }) => {
  const origin = 'http://127.0.0.1:3199';
  const reader = { Authorization: 'Bearer mock_token' };
  const author = { Authorization: 'Bearer alice_mock_token' };
  const body = 'A result from the local filter test';
  const post = await request.post(origin + '/api/v1/statuses', { headers: author, form: { status: body } });
  expect(post.ok()).toBe(true);
  const { id } = await post.json();
  const filters = origin + '/api/v2/filters';
  const created = await request.post(filters, { headers: reader, data: { title: 'Match results', context: ['thread'], filter_action: 'warn' } });
  expect(created.ok()).toBe(true);
  const filter = filters + '/' + (await created.json()).id;
  try {
    const match = await request.post(filter + '/statuses', { headers: reader, data: { status_id: id } });
    expect(match.ok()).toBe(true);
    await page.goto('v3/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
    await page.goto('v3/#/@alice/' + id);
    const warning = page.locator('.detailed-status__wrapper.status__wrapper--filtered');
    await expect(warning).toContainText('Match results');
    await expect(page.locator('.detailed-status')).toHaveCount(0);
    await warning.getByRole('button', { name: 'Show more' }).press('Enter');
    await expect(page.locator('.detailed-status')).toContainText(body);

    const changed = await request.put(filter, { headers: reader, data: { filter_action: 'hide' } });
    expect(changed.ok()).toBe(true);
    const fetched = page.waitForResponse(origin + '/api/v1/statuses/' + id);
    await page.reload();
    const reloaded = await (await fetched).json();
    expect(reloaded.filtered.map(match => match.filter.filter_action)).toContain('hide');
    await expect(page.getByText('This resource could not be found', { exact: true })).toBeVisible();
    await expect(page.locator('.detailed-status')).toHaveCount(0);
    await expect(warning).toHaveCount(0);
  } finally {
    await request.delete(filter, { headers: reader });
    await request.delete(origin + '/api/v1/statuses/' + id, { headers: author });
  }
});
