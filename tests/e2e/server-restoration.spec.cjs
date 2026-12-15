const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
const shared = 'old-mastodon:signin';

for (const version of ['v0','v3','v4','v4.7','v5']) {
  test(version + ' re-verifies shared sign-in after rate limiting and rejects expired credentials', async ({ page }) => {
    await page.goto(version + '/');
    await page.evaluate(({origin,shared}) => localStorage.setItem(shared, JSON.stringify({
      origin, token:'mock_token', scope:'read write follow',
    })), {origin,shared});
    const path = origin + '/api/v1/accounts/verify_credentials';
    await page.route(path, route => route.fulfill({status:429,json:{error:'Busy'}}));
    await page.reload();
    await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
    const key = 'old-mastodon:' + version + ':session';
    expect(await page.evaluate(key => sessionStorage.getItem(key),key)).toBeNull();
    expect(await page.evaluate(key => localStorage.getItem(key) !== null,shared)).toBe(true);
    await page.unroute(path);
    await page.getByRole('button', { name:'Retry', exact:true }).click();
    await expect.poll(() => page.evaluate(key => !!JSON.parse(sessionStorage.getItem(key))?.accountId,key)).toBe(true);
    await page.route(path, route => route.fulfill({status:503,json:{error:'Unavailable'}}));
    await page.reload();
    await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible();
    expect(await page.evaluate(key => !!JSON.parse(sessionStorage.getItem(key))?.token,key)).toBe(true);
    await page.unroute(path);
    await page.evaluate(key => sessionStorage.removeItem(key),key);
    await page.route(path, route => route.fulfill({status:401,json:{error:'Expired'}}));
    await page.reload();
    await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
    expect(await page.evaluate(key => localStorage.getItem(key),shared)).toBeNull();
    expect(await page.evaluate(key => sessionStorage.getItem(key),key)).toBeNull();
  });
}

test('v5 uses v1 instance metadata and legacy trends after 404', async ({ page }) => {
  await page.route(origin + '/api/v2/instance', route => route.fulfill({status:404,json:{}}));
  await page.route(origin + '/api/v1/instance', route => route.fulfill({json:{
    uri:'legacy.example',title:'Legacy instance',short_description:'A legacy server description',languages:['en'],
    registrations:false, contact_account:null,thumbnail:null,
  }}));
  await page.route(origin + '/api/v1/trends/tags*', route => route.fulfill({status:404,json:{}}));
  await page.route(origin + '/api/v1/trends', route => route.fulfill({json:[{name:'archivetag',history:[]}]}));
  await page.goto('v5/?server=' + encodeURIComponent(origin) + '#/explore/tags');
  await expect(page.getByText('archivetag',{exact:true}).first()).toBeVisible();
  await expect(page.getByText('A legacy server description',{exact:true}).first()).toBeVisible();
  await expect(page.locator('.notification-bar').filter({hasText:'404'})).toHaveCount(0);
});

test('v5 can insert late custom emoji without an ETag', async ({ page, baseURL }) => {
  await page.addInitScript(({ origin, shared }) => {
    sessionStorage.setItem(shared, JSON.stringify({ origin, token: 'mock_token', scope: 'read write follow' }));
  }, { origin, shared });
  let releaseEmoji;
  const pickerOpen = new Promise(resolve => { releaseEmoji = resolve; });
  const url = new URL('v4/images/void.png', baseURL).href;
  await page.route(origin + '/api/v1/custom_emojis', async route => {
    await pickerOpen;
    await route.fulfill({ json: [{ shortcode:'gtsprobe',url,static_url:url,visible_in_picker:true }] });
  });
  await page.goto('v5/');
  await page.getByRole('button', { name:'New Post', exact:true }).first().click();
  await page.getByRole('button', { name:'Insert emoji' }).first().click();
  await expect(page.locator('.emoji-mart')).toBeVisible();
  releaseEmoji();
  await page.getByRole('button',{name:'gtsprobe',exact:true}).first().click();
  await expect(page.locator('textarea:visible').first()).toHaveValue(/:gtsprobe:/);
});

test('v5 distinguishes missing optional GTS features from empty lists', async ({page}) => {
  await page.addInitScript(({origin,shared}) => sessionStorage.setItem(shared, JSON.stringify({
    origin, token:'mock_token', scope:'read write follow',
  })), {origin,shared});
  await page.route(origin + '/api/v1/followed_tags*', route => route.fulfill({
    json:[{name:'emptyhistory',url:origin+'/tags/emptyhistory',following:true,history:[]}],
  }));
  await page.goto('v5/#/followed_tags');
  await expect(page.getByRole('button',{name:'Unfollow',exact:true}).first()).toBeVisible();
  await page.route('**/api/v1/accounts/*/collections', route => route.fulfill({status:404,json:{}}));
  await page.goto('v5/#/@testuser/collections');
  await expect(page.getByText('Collections are unavailable on this server.')).toBeVisible();
  await page.route(origin + '/api/v1/notifications/requests*',route => route.fulfill({status:404,json:{}}));
  await page.goto('v5/#/notifications/requests');
  await expect(page.getByText('Filtered notifications are unavailable on this server.')).toBeVisible();
  await expect(page.locator('.notification-bar').filter({hasText:'404'})).toHaveCount(0);
});
