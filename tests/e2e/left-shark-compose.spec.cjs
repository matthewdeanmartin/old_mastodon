const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(origin => sessionStorage.setItem('old-mastodon:v0:session',
    JSON.stringify({ origin, token: 'mock_token', scope: 'read write follow' })), origin);
});

function create(request, token, data) {
  return request.post(origin + '/api/v1/statuses', { headers: { Authorization: 'Bearer ' + token }, data }).then(r => r.json());
}

test('Left Shark publishes a quote with a policy and revokes a quote of its own post', async ({ page, request }) => {
  const own = await create(request, 'mock_token', { status: 'My original', visibility: 'public', quote_approval_policy: 'public' });
  const other = await create(request, 'alice_mock_token', { status: 'Alice original', visibility: 'public', quote_approval_policy: 'public' });
  await page.goto('v0/#/statuses/' + other.id);
  const entry = page.locator('.entry').filter({ hasText: 'Alice original' }).first();
  await expect(entry.getByRole('button', { name: 'Edit', exact: true })).toHaveCount(0);
  await entry.getByRole('button', { name: 'Quote', exact: true }).click();
  const form = entry.locator('form');
  await expect(form.locator('[type=file]')).toHaveCount(0);
  await form.getByRole('textbox').fill('Quoting Alice');
  await form.getByRole('button', { name: 'More', exact: true }).click();
  await form.getByLabel('Who can quote').selectOption('followers');
  const created = page.waitForResponse(r => r.url() === origin + '/api/v1/statuses' && r.request().method() === 'POST');
  await form.getByRole('button', { name: 'Post update' }).click();
  const response = await created;
  expect(response.ok()).toBeTruthy();
  const post = await response.json();
  expect(post.quote.quoted_status.id).toBe(other.id);
  expect(post.quote_approval_policy).toBe('followers');
  await expect(page.locator('blockquote')).toContainText('Alice original');

  const quoting = await create(request, 'alice_mock_token', { status: 'A quotation', quoted_status_id: own.id });
  await page.goto('v0/#/statuses/' + quoting.id);
  const revoke = page.getByRole('button', { name: /Remove my post/ });
  page.once('dialog', dialog => dialog.dismiss());
  await revoke.click();
  await expect(page.locator('blockquote')).toContainText('My original');
  page.once('dialog', dialog => dialog.accept());
  await revoke.click();
  await expect(page.getByText('Post removed by author')).toBeVisible();
  await expect(page.locator('blockquote')).toHaveCount(0);
});

test('Left Shark enforces server limits and retries a media post with its description', async ({ page }) => {
  await page.route(origin + '/api/v2/instance', async route => {
    const result = await route.fetch();
    const data = await result.json();
    Object.assign(data.configuration.statuses, { max_characters: 8, characters_reserved_per_url: 4, max_media_attachments: 1 });
    await route.fulfill({ json: data });
  });
  let uploads = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url() === origin + '/api/v2/media') uploads++; });
  const attempts = [];
  await page.route(origin + '/api/v1/statuses', async route => {
    attempts.push(route.request().headers()['idempotency-key']);
    if (attempts.length === 1) await route.fulfill({ status: 503, json: {} });
    else await route.continue();
  });
  await page.goto('v0/');
  const form = page.locator('form.new_status');
  await expect(form.locator('select, input[type=file], output')).toHaveCount(0);
  await form.getByRole('button', { name: 'More', exact: true }).click();
  await expect(form.locator('output')).toHaveText('8');
  const text = form.getByPlaceholder('What are you up to?');
  await text.fill('123456789');
  const submit = form.getByRole('button', { name: 'Post update' });
  await expect(submit).toBeDisabled();
  await text.fill('🌈 https://example.org/long');
  await expect(form.locator('output')).toHaveText('2');
  await text.fill('');
  const png = { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64') };
  await form.locator('input[type=file]').setInputFiles(png);
  await expect(form.locator('input[type=file]')).toHaveCount(0);
  await expect(form.getByRole('button', { name: 'Add a poll' })).toHaveCount(0);
  page.once('dialog', dialog => dialog.dismiss());
  await submit.click();
  expect(uploads).toBe(0);
  await form.getByLabel(/Add alt text/).fill('Rainbow');
  await submit.click();
  await expect(form.getByRole('alert')).toBeVisible();
  await submit.click();
  await expect(page.getByAltText('Rainbow')).toBeVisible();
  expect(uploads).toBe(1);
  expect(attempts).toHaveLength(2);
  expect(attempts[0]).toBeTruthy();
  expect(attempts[1]).toBe(attempts[0]);
});

test('Left Shark edits source text and a content warning while preserving the existing poll', async ({ page, request }) => {
  const post = await create(request, 'mock_token', { status: 'Before', spoiler_text: 'Plot', visibility: 'unlisted', sensitive: true,
    poll: { options: ['One', 'Two'], multiple: true, expires_in: 3600 } });
  await page.goto('v0/#/statuses/' + post.id);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const form = page.locator('form.new_status');
  await expect(form.getByPlaceholder('What are you up to?')).toHaveValue('Before');
  await form.getByPlaceholder('What are you up to?').fill('After');
  await form.getByLabel('Content warning').fill('Ending');
  const edited = page.waitForResponse(r => r.url().endsWith('/statuses/' + post.id) && r.request().method() === 'PUT');
  await form.getByRole('button', { name: 'Save' }).click();
  const response = await edited;
  expect(response.request().postDataJSON()).toMatchObject({ status: 'After', spoiler_text: 'Ending', visibility: 'unlisted', sensitive: true,
    poll: { multiple: true, options: ['One','Two'] } });
  expect(response.request().postDataJSON().poll.expires_in).toBeGreaterThan(3500);
  await expect(page.getByText('Ending', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Show more' }).click();
  await expect(page.getByText('After', { exact: true })).toBeVisible();
  await expect(page.locator('.shark-poll')).toContainText('Two');
});

test('Left Shark keeps the August 2016 home form geometry and timeline controls', async ({ page }) => {
  await page.goto('v0/');
  const form = page.locator('form.new_status');
  await expect(form.getByRole('button', { name: 'Post update' })).toBeVisible();
  await expect(form.locator('select, input[type=file], output')).toHaveCount(0);
  await expect(page.locator('.activity-stream .shark-post-actions')).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  // Render the original home/index.html.haml form at the same width.
  const bounds = await form.evaluate(current => {
    const reference = current.cloneNode(false);
    reference.append(current.querySelector('.status_text').cloneNode(true));
    const actions = current.querySelector('.form-actions').cloneNode(false);
    actions.append(current.querySelector('[type=submit]').cloneNode(true));
    reference.append(actions);
    current.after(reference);
    function measure(form) {
      const box = form.getBoundingClientRect();
      return [box.height, ...['textarea', '[type=submit]'].flatMap(selector => {
        const rect = form.querySelector(selector).getBoundingClientRect();
        return [rect.left - box.left, rect.top - box.top, rect.width, rect.height];
      })];
    }
    const result = { actual: measure(current), original: measure(reference) };
    reference.remove();
    return result;
  });
  expect(bounds.actual).toEqual(bounds.original);
  await page.screenshot({ path: test.info().outputPath('left-shark-dashboard.png') });
});

test('Left Shark publishes a content warning and sensitive media from More', async ({ page, request }) => {
  await page.goto('v0/');
  const form = page.locator('form.new_status');
  await expect(form.getByLabel('Content warning')).toHaveCount(0);
  await form.getByRole('button', { name: 'More', exact: true }).click();
  await form.getByLabel('Content warning').fill('Story ending');
  await form.getByPlaceholder('What are you up to?').fill('The final scene');
  await form.locator('input[type=file]').setInputFiles({
    name: 'scene.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=', 'base64'),
  });
  const sensitive = form.getByLabel('Mark as sensitive');
  await expect(sensitive).toBeChecked();
  await form.getByLabel('Content warning').fill('');
  await sensitive.check();
  await form.getByLabel('Content warning').fill('Story ending');
  await form.getByLabel(/Add alt text/).fill('A closing curtain');
  await form.getByRole('button', { name: 'More', exact: true }).click();
  await expect(form.getByLabel('Content warning')).toHaveValue('Story ending');
  const published = page.waitForResponse(r => r.url() === origin + '/api/v1/statuses' && r.request().method() === 'POST');
  await form.getByRole('button', { name: 'Post update' }).click();
  const post = await (await published).json();
  const saved = await (await request.get(origin + '/api/v1/statuses/' + post.id)).json();
  expect(saved).toMatchObject({ spoiler_text: 'Story ending', sensitive: true });
  const entry = page.locator('.entry').filter({ hasText: 'Story ending' }).first();
  await expect(entry.getByText('The final scene')).toHaveCount(0);
  await entry.getByRole('button', { name: 'Show more' }).click();
  await expect(entry.getByText('The final scene')).toBeVisible();
  await expect(entry.getByAltText('A closing curtain')).toHaveCount(0);
  await entry.getByRole('button', { name: 'Show sensitive media' }).click();
  await expect(entry.getByAltText('A closing curtain')).toBeVisible();
});
