const { test, expect } = require('@playwright/test');
test('root explains the project, rebranding, and all four destinations', async ({page}, info) => {
  await page.goto('./');
  await expect(page.getByRole('heading', {name:'Rebranding is planned'})).toBeVisible();
  await expect(page.getByText('That work has not happened yet.', {exact:false})).toBeVisible();
  for (const version of ['v1','v2','v3','v4']) {
    await page.getByRole('link', {name:new RegExp('Open ' + version + ' preview')}).click();
    await expect(page.getByRole('heading', {name:'Old Mastodon ' + version, exact:true})).toBeVisible();
    await expect(page.getByRole('button', {name:'Sign in', exact:true})).toBeEnabled();
    await page.getByRole('link', {name:'Choose a version'}).click();
  }
  await page.screenshot({path:info.outputPath('picker-desktop.png'), fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:info.outputPath('picker-mobile.png'), fullPage:true});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});
