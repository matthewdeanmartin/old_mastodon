// Security backports for the older interfaces (see SECURITY.md), exercised with
// hostile data injected through the mock server's fault rules.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const headers = { Authorization: 'Bearer mock_token' };

async function fault(request, path, body) {
  const response = await request.post(`${origin}/api/v1/_mock/faults`, { data: { match: { path }, effect: { type: 'status', status: 200, body }, count: 20 } });
  expect(response.ok()).toBeTruthy();
  return (await response.json()).id;
}
// Single-post route: /statuses/:id until 3.0, /@acct/:id afterwards.
const postRoute = (version, id) => ['v1', 'v2'].includes(version) ? `#/statuses/${id}` : `#/@testuser/${id}`;
const clear = (request, ids) => Promise.all(ids.map(id => request.delete(`${origin}/api/v1/_mock/faults/${id}`)));

async function login(page, version) {
  await page.goto(version + '/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
}

// CVE-2023-36459: link-preview embed HTML must not run script, even if a
// server sends it unsanitized.
for (const version of ['v1', 'v2', 'v3', 'v4']) {
  test(`${version} link-preview embeds keep only the player iframe`, async ({ page, request }) => {
    const post = await (await request.post(`${origin}/api/v1/statuses`, { headers, form: { status: `${version} embed check` } })).json();
    const card = {
      url: 'https://www.youtube.com/watch?v=guvFKt_Zjqw', title: 'Embed check', description: '', type: 'video',
      author_name: '', author_url: '', provider_name: 'YouTube', provider_url: 'https://www.youtube.com/',
      html: '<iframe src="https://www.youtube.com/embed/guvFKt_Zjqw" width="480" height="270" onload="window.compromised=1"></iframe><img src="x" onerror="window.compromised=1"><script>window.compromised=1</script>',
      width: 480, height: 270, image: null, embed_url: '', blurhash: null, authors: [],
    };
    // The app may already hold the post from the home timeline, so serve the card there too.
    const ids = [await fault(request, `/api/v1/statuses/${post.id}`, { ...post, card }), await fault(request, '/api/v1/timelines/home', [{ ...post, card }])];
    try {
      await login(page, version);
      await page.goto(page.url().split('#')[0] + postRoute(version, post.id));
      // 1.6 shows the player straight away; later versions show a preview with a play button.
      const cardSelector = version === 'v1' ? '.status-card-video' : '.status-card';
      const preview = page.locator(`.detailed-status ${cardSelector}`).first();
      await expect(preview).toBeAttached();
      if (version !== 'v1') await preview.locator('.status-card__actions button').first().click();
      await expect(page.locator(`${cardSelector} iframe[src^="https://www.youtube.com/embed/"]`)).toBeAttached();
      expect(await page.locator(`${cardSelector} img[onerror], ${cardSelector} iframe[onload], ${cardSelector} script`).count()).toBe(0);
      expect(await page.evaluate(() => window.compromised)).toBeUndefined();
    } finally { await clear(request, ids); }
  });
}

// Mastodon #17041: replies that point at each other must not hang the thread view.
for (const version of ['v2', 'v3', 'v4']) {
  test(`${version} a reply cycle does not hang the thread view`, async ({ page, request }) => {
    const a = await (await request.post(`${origin}/api/v1/statuses`, { headers, form: { status: `${version} cycle A` } })).json();
    const b = await (await request.post(`${origin}/api/v1/statuses`, { headers, form: { status: `${version} cycle B` } })).json();
    const cycleA = { ...a, in_reply_to_id: b.id, in_reply_to_account_id: b.account.id };
    const cycleB = { ...b, in_reply_to_id: a.id, in_reply_to_account_id: a.account.id };
    const ids = [
      await fault(request, `/api/v1/statuses/${a.id}`, cycleA),
      await fault(request, `/api/v1/statuses/${a.id}/context`, { ancestors: [cycleB], descendants: [cycleB] }),
    ];
    try {
      await login(page, version);
      await page.goto(page.url().split('#')[0] + postRoute(version, a.id));
      // The thread view itself must render, with the cycle's other post in it.
      await expect(page.locator('.detailed-status').getByText(`${version} cycle A`, { exact: true })).toBeVisible();
      await expect(page.locator('.status__wrapper, .status').filter({ hasText: `${version} cycle B` }).first()).toBeVisible();
    } finally { await clear(request, ids); }
  });
}
