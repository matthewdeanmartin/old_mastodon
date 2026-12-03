const {test,expect} = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';
async function login(page) {
  await page.goto('v1/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.locator('.drawer')).toBeVisible();
}

test('original column pinning, movement and removal survive reload', async ({page},info) => {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.setViewportSize({width:1600,height:900});
  await login(page);
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  const column = page.locator('.column').filter({has:page.getByRole('button',{name:'Local timeline',exact:true})});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/ Pin$/}).click();
  await page.getByRole('link',{name:'Getting started',exact:true}).first().click();
  await expect(column).toBeVisible();
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:'Move column to the left'}).click();
  await page.reload();
  const headings = page.locator('.columns-area > .column > .column-header__wrapper > .column-header');
  await expect(headings).toHaveCount(3);
  expect(await headings.evaluateAll(nodes=>nodes.map(node=>node.getAttribute('aria-label')))).toEqual(['Home','Local timeline','Notifications']);
  await expect(column).toHaveCSS('width','330px');
  await page.screenshot({path:info.outputPath('original-v1-pinned-columns.png'),fullPage:true,animations:'disabled'});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/ Unpin$/}).click();
  await page.reload();
  await expect(column).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('server links leave Pages and original emoji assets load locally', async ({page},info) => {
  const missing=[];
  // old-mastodon.json is optional (hosted mode only), so its absence is expected.
  page.on('response',response=>{if(response.status()>=400 && !response.url().endsWith('/old-mastodon.json')) missing.push(response.url());});
  await login(page);
  await expect(page.getByRole('link',{name:'Preferences',exact:true}).first()).toHaveAttribute('href',origin+'/settings/preferences');
  await expect(page.getByRole('link',{name:/Edit profile.*opens on your server/})).toHaveAttribute('href',origin+'/settings/profile');
  await expect(page.getByRole('link',{name:/About this instance/})).toHaveAttribute('href',origin+'/about');
  await page.getByRole('button',{name:'Insert emoji',exact:true}).click();
  await expect(page.locator('.emoji-dialog')).toBeVisible();
  const emoji = page.locator('.emoji-dialog').getByRole('option').first().locator('img');
  await expect(emoji).toBeVisible();
  await expect.poll(()=>emoji.evaluate(image=>image.complete && image.naturalWidth>0)).toBe(true);
  await emoji.click();
  await expect(page.getByPlaceholder('What is on your mind?')).not.toHaveValue('');
  await page.screenshot({path:info.outputPath('original-v1-emoji-composer.png'),fullPage:true,animations:'disabled'});
  await page.locator('.navigation-bar__profile-account').click();
  await page.locator('.account__action-bar').getByRole('button',{name:'Menu',exact:true}).click();
  await expect(page.locator('.account__action-bar').getByRole('button',{name:/Edit profile.*opens on your server/})).toHaveAttribute('href',origin+'/settings/profile');
  expect(missing).toEqual([]);
});
