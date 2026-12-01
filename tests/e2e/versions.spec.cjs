const { test, expect } = require('@playwright/test');
for (const version of ['v1', 'v2', 'v3', 'v4']) {
test.describe(version, () => {
const mock = 'http://127.0.0.1:3199';
async function login(page) {
  await page.goto(version + '/');
  await page.getByLabel('Instance').fill(mock);
  await page.getByRole('button', {name:'Sign in', exact:true}).click();
  await expect(page).toHaveURL(/3199\/oauth\/authorize/);
  await page.getByRole('button', {name:/testuser/i}).click();
  await expect(version !== 'v4' ? page.locator('.navigation-bar__profile-account') : page.getByText('Signed in as @testuser')).toBeVisible();
}
test('OAuth, real home timeline, CW, reload, instance links, logout', async ({page, request}, info) => {
  const errors = []; page.on('pageerror', error => errors.push(error.message));
  const response = await request.post(`${mock}/api/v1/statuses`, {headers:{Authorization:'Bearer mock_token'}, form:{status:'A real mock-server post', spoiler_text:'Test warning'}});
  expect(response.ok()).toBeTruthy();
  await login(page);
  await expect(page.getByText('Test warning', {exact:true}).first()).toBeVisible();
  await page.getByRole('button', {name:'Show more', exact:true}).first().click();
  await expect(page.getByText('A real mock-server post', {exact:true}).first()).toBeVisible();
  await page.screenshot({path:info.outputPath(version + '-desktop.png'), fullPage:true});
  await page.setViewportSize({width:390,height:844});
  if (version !== 'v4') await page.goto(version + '/#/getting-started');
  await expect(version !== 'v4' ? page.getByRole('link', {name:'Logout',exact:true}).first() : page.getByRole('button', {name:'Log out'})).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.screenshot({path:info.outputPath(version + '-mobile.png'), fullPage:true});
  await page.setViewportSize({width:1280,height:720});
  await expect((version !== 'v4' ? page.getByRole('link', {name:'Edit profile'}) : page.getByRole('link', {name:'Account settings on your instance'}))).toHaveAttribute('href', `${mock}/settings/profile`);
  await page.reload();
  await expect(version !== 'v4' ? page.locator('.navigation-bar__profile-account') : page.getByText('Signed in as @testuser')).toBeVisible();
  await (version !== 'v4' ? page.getByRole('link', {name:'Logout',exact:true}).first() : page.getByRole('button', {name:'Log out'})).click();
  if (version === 'v3') await page.getByRole('button', {name:'Log out',exact:true}).click();
  await expect(page.getByRole('button', {name:'Sign in', exact:true})).toBeEnabled();
  expect(await page.evaluate(v => sessionStorage.getItem('old-mastodon:' + v + ':session'), version)).toBeNull();
  expect(errors).toEqual([]);
});
test('rejects an unsolicited OAuth callback and clears URL', async ({page}) => {
  await page.goto(version + '/?code=untrusted&state=wrong');
  await expect(page.getByRole('alert')).toContainText('No pending sign-in');
  await expect(page).toHaveURL(new RegExp('/' + version + '/$'));
});
test('rejects insecure remote instances', async ({page}) => {
  await page.goto(version + '/');
  await page.getByLabel('Instance').fill('http://example.org');
  await page.getByRole('button', {name:'Sign in', exact:true}).click();
  await expect(page.getByRole('alert')).toContainText('HTTPS');
});
test('rejects a callback with mismatched state', async ({page}) => {
  await page.goto(version + '/');
  await page.evaluate(v => sessionStorage.setItem('old-mastodon:' + v + ':oauth', JSON.stringify({state:'expected', created:Date.now()})), version);
  await page.goto(version + '/?code=untrusted&state=wrong');
  await expect(page.getByRole('alert')).toContainText('verification failed');
  expect(await page.evaluate(v => sessionStorage.getItem('old-mastodon:' + v + ':oauth'), version)).toBeNull();
});
test('expired credentials return to a usable sign-in screen', async ({page}) => {
  await page.goto(version + '/');
  await page.evaluate(v => sessionStorage.setItem('old-mastodon:' + v + ':session', JSON.stringify({origin:'http://127.0.0.1:3199',token:'invalid-token',scope:'read write follow'})), version);
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Instance request failed');
  await expect(page.getByRole('button', {name:'Sign in', exact:true})).toBeEnabled();
  expect(await page.evaluate(v => sessionStorage.getItem('old-mastodon:' + v + ':session'), version)).toBeNull();
});

});
}
