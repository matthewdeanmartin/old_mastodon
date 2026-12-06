const { test, expect } = require('@playwright/test');
const axe = require('axe-core');
const origin = 'http://127.0.0.1:3199';
const headers = { Authorization: 'Bearer mock_token' };

async function signIn(page, version) {
  await page.goto(version + '/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
}

for (const version of ['v3', 'v4']) {
  test(version + ' publishes a quote, opens its original card and revokes it', async ({ page, request }) => {
    const original = await (await request.post(origin + '/api/v1/statuses', { headers, form: { status: 'Quoted original ' + version + ' https://example.org/post' } })).json();
    await signIn(page, version);
    await page.goto(version + '/#/@testuser/' + original.id);
    await expect(page.locator('.detailed-status')).toContainText('Quoted original');
    await page.locator('.detailed-status__wrapper').getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: 'Quote', exact: true }).click();
    const composer = page.getByPlaceholder("What's on your mind?");
    await composer.fill('Quote comment ' + version);
    const policy = page.locator('.compose-form__buttons').getByRole('button', { name: /Who can quote/ });
    await policy.click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: 'Followers only' }).check();
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await policy.click();
    await expect(dialog.getByRole('radio', { name: 'Followers only' })).not.toBeChecked();
    await dialog.getByRole('radio', { name: 'Followers only' }).check();
    await dialog.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(policy).toHaveAccessibleName(/Followers only/);
    const response = page.waitForResponse(r => r.url() === origin + '/api/v1/statuses' && r.request().method() === 'POST');
    await composer.press('Control+Enter');
    const sent = await response;
    expect(sent.request().postDataJSON()).toMatchObject({ quoted_status_id: original.id, quote_approval_policy: 'followers' });
    const comment = await sent.json();
    await page.goto(version + '/#/@testuser/' + comment.id);
    const card = page.locator('.detailed-status blockquote');
    await expect(card).toContainText('Quoted original');
    for (const theme of ['dark', 'light']) {
      await page.evaluate(theme => window.oldMastodonAppearance.set(theme), theme);
      await page.reload();
      await expect(card).toContainText('Quoted original');
      await page.evaluate(axe.source);
      const contrast = await card.evaluate(async node => {
        const result = await window.axe.run(node, { runOnly: ['color-contrast'] });
        return result.violations.flatMap(issue => issue.nodes.map(node => [node.target, node.failureSummary]));
      });
      expect(contrast, theme + ' quoted post').toEqual([]);
    }
    await page.locator('.detailed-status__wrapper > .detailed-status__action-bar').getByRole('button', { name: 'More', exact: true }).click();
    await page.getByRole('button', { name: /Remove my post from/ }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove post', exact: true }).click();
    await expect(page.locator('.detailed-status')).toContainText('Post removed by author');
    await expect(card).toHaveCount(0);
  });

  test(version + ' reviews and resolves a notification request in the classic column', async ({ page, request }) => {
    const account = await (await request.get(origin + '/api/v1/accounts/lookup?acct=alice')).json();
    const requests = origin + '/api/v1/notifications/requests';
    let firstLoad = true;
    await page.route(url => url.pathname === '/api/v1/notifications/requests', route => {
      if (firstLoad) {
        firstLoad = false;
        return route.fulfill({ status: 503, json: { error: 'Try again' } });
      }
      if (new URL(route.request().url()).searchParams.has('max_id')) {
        return route.fulfill({ json: [{ id: '70', account }] });
      }
      return route.fulfill({ headers: { Link: '<' + requests + '?max_id=71>; rel="next"', 'Access-Control-Expose-Headers': 'Link' }, json: [{ id: '71', account }] });
    });
    await page.route(requests + '/70/dismiss', route => route.fulfill({ json: {} }));
    await page.route(requests + '/71/accept', route => route.fulfill({ json: {} }));
    await signIn(page, version);
    await page.goto(version + '/#/notifications/requests');
    await page.getByRole('button', { name: 'Retry' }).click();
    const accept = page.getByRole('button', { name: 'Accept', exact: true });
    await expect(accept).toBeVisible();
    const accepted = page.waitForRequest(r => r.url() === requests + '/71/accept' && r.method() === 'POST');
    await accept.press('Enter');
    await accepted;
    await page.getByRole('button', { name: 'Load more' }).click();
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await expect(page.getByText(/All clear!/)).toBeVisible();
  });
}

test('v3 follows and unfollows a hashtag from its original column header', async ({ page }) => {
  await signIn(page, 'v3');
  await page.goto('v3/#/timelines/tag/classicbackfill');
  const follow = page.getByRole('button', { name: 'Follow hashtag', exact: true });
  await follow.click();
  const unfollow = page.getByRole('button', { name: 'Unfollow hashtag', exact: true });
  await expect(unfollow).toHaveAttribute('aria-pressed', 'true');
  await unfollow.click();
  await expect(follow).toHaveAttribute('aria-pressed', 'false');
});

for (const version of ['v3', 'v4']) {
  test(version + ' removes a follower after confirmation on their profile', async ({ page, request }) => {
    const me = await (await request.get(origin + '/api/v1/accounts/verify_credentials', { headers })).json();
    const aliceHeaders = { Authorization: 'Bearer alice_mock_token' };
    const alice = await (await request.get(origin + '/api/v1/accounts/verify_credentials', { headers: aliceHeaders })).json();
    await request.post(origin + '/api/v1/accounts/' + me.id + '/follow', { headers: aliceHeaders });
    await signIn(page, version);
    await page.goto(version + '/#/@alice');
    await expect(page.locator('.account__header').getByText('Follows you', { exact: true })).toBeVisible();
    await page.locator('.account__header').getByRole('button', { name: 'Menu', exact: true }).click();
    await page.getByRole('button', { name: 'Remove follower', exact: true }).click();
    const result = page.waitForResponse(r => r.url().endsWith('/' + alice.id + '/remove_from_followers'));
    await page.getByRole('dialog').getByRole('button', { name: 'Remove follower' }).click();
    expect((await (await result).json()).followed_by).toBe(false);
  });
}

test('v3 translates a post and restores its original text', async ({ page, request }) => {
  const item = await (await request.post(origin + '/api/v1/statuses', { headers, form: { status: 'Un bon matin', language: 'fr' } })).json();
  await page.route(origin + '/api/v2/instance', async route => {
    const data = await (await route.fetch()).json();
    data.configuration.translation = { enabled: true };
    await route.fulfill({ json: data });
  });
  await page.route(origin + '/api/v1/statuses/' + item.id + '/translate', route =>
    route.fulfill({ json: { content: '<p>A good morning</p>', detected_source_language: 'fr', provider: 'test' } }));
  await signIn(page, 'v3');
  await page.goto('v3/#/@testuser/' + item.id);
  const post = page.locator('.detailed-status');
  await post.getByRole('button', { name: 'Translate', exact: true }).click();
  await expect(post).toContainText('A good morning');
  await post.getByRole('button', { name: 'Show original' }).click();
  await expect(post).toContainText('Un bon matin');
});
