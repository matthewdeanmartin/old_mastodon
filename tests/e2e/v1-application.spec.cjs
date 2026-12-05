const { test, expect } = require('@playwright/test');
async function login(page) {
  await page.goto('v1/');
  await page.getByLabel('Your Mastodon server').fill('http://127.0.0.1:3199');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.getByPlaceholder('What is on your mind?')).toBeVisible();
}
test('original columns, composer, navigation and mobile tabs', async ({page,request}, info) => {
  const errors=[]; page.on('pageerror',error=>errors.push(error.message));
  await request.post('http://127.0.0.1:3199/api/v1/statuses',{headers:{Authorization:'Bearer mock_token'},form:{status:'The original Mastodon UI, connected to the mock server.'}});
  await login(page);
  await expect(page.locator('.standalone')).toHaveCount(0);
  await expect(page.locator('.drawer')).toBeVisible();
  await expect(page.locator('.column-header').filter({hasText:'Home'})).toBeVisible();
  await expect(page.locator('.column-header').filter({hasText:'Notifications'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Getting started'})).toBeVisible();
  const footer = page.locator('.getting-started__footer');
  await expect(footer.getByRole('link', { name: 'FAQ', exact: true })).toHaveAttribute('href', 'https://fedi.tips/');
  await expect(footer.getByRole('link', { name: 'User Guide', exact: true })).toHaveAttribute('href', 'https://docs.joinmastodon.org/user/signup/');
  await expect(footer.getByRole('link', { name: 'Apps', exact: true })).toHaveAttribute('href', 'https://joinmastodon.org/apps');
  await expect(footer.getByRole('link', { name: 'mastodon/mastodon', exact: true })).toHaveAttribute('href', 'https://github.com/mastodon/mastodon');
  await expect(page.getByText('The original Mastodon UI, connected to the mock server.',{exact:true})).toBeVisible();
  await page.screenshot({path:info.outputPath('original-v1-desktop.png'),fullPage:true,animations:'disabled'});
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  await expect(page).toHaveURL(/#\/timelines\/public\/local$/);
  await expect(page.locator('.column-header').filter({hasText:'Local timeline'})).toBeVisible();
  await page.reload();
  await expect(page.locator('.column-header').filter({hasText:'Local timeline'})).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator('.drawer')).toHaveCount(0);
  await page.getByRole('link',{name:'Compose',exact:true}).click();
  await expect(page.getByPlaceholder('What is on your mind?')).toBeVisible();
  await expect(page.locator('.tabs-bar__link.active')).toHaveAttribute('href','#/statuses/new');
  await page.screenshot({path:info.outputPath('original-v1-mobile.png'),fullPage:true,animations:'disabled'});
  expect(errors).toEqual([]);
});
test('original composer posts to the mock server and opens the status', async ({page,request}) => {
  await login(page);
  const text='Original v1 composer '+Date.now();
  await page.getByPlaceholder('What is on your mind?').fill(text);
  await page.getByRole('button',{name:'Toot!',exact:true}).click();
  await expect(page.getByPlaceholder('What is on your mind?')).toHaveValue('');
  await expect(page.getByText(text,{exact:true})).toBeVisible();
  const response=await request.get('http://127.0.0.1:3199/api/v1/timelines/home',{headers:{Authorization:'Bearer mock_token'}});
  const status=(await response.json()).find(status=>status.content.includes(text));
  expect(status).toBeTruthy();
  await page.getByText(text,{exact:true}).click();
  await expect(page).toHaveURL(new RegExp('#/statuses/'+status.id+'$'));
  await expect(page.locator('.detailed-status').getByText(text,{exact:true})).toBeVisible();
});
test('old read-only preview sessions require fresh authorization', async ({page}) => {
  await page.goto('v1/');
  await page.evaluate(() => sessionStorage.setItem('old-mastodon:v1:session',JSON.stringify({origin:'http://127.0.0.1:3199',token:'mock_token',scope:'read'})));
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Please sign in again');
  await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeEnabled();
});
