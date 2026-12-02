const { test, expect } = require('@playwright/test');
const versions = ['v1', 'v2', 'v3', 'v4', 'v4.3', 'v5'];

test('@smoke landing page explains the site and opens every version', async ({page}, info) => {
  await page.goto('./');
  await expect(page.getByRole('heading', {name:'Pick a version'})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Good to know'})).toBeVisible();
  for (const version of versions) {
    await page.getByRole('link', {name:new RegExp('Open ' + version.replace('.', '\\.') + '$')}).click();
    await expect(page.getByRole('heading', {name:'Old Mastodon ' + version, exact:true})).toBeVisible();
    await expect(page.getByRole('button', {name:'Sign in', exact:true})).toBeEnabled();
    await page.getByRole('link', {name:'Choose a different version'}).click();
  }
  await page.screenshot({path:info.outputPath('picker-desktop.png'), fullPage:true});
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:info.outputPath('picker-mobile.png'), fullPage:true});
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
});

test.describe('Russian landing page', () => {
  test.use({locale:'ru-RU',viewport:{width:390,height:844}});

  // Most landing text is waiting for retranslation; untranslated text stays English.
  test('uses the browser language and supports an explicit language choice', async ({page}, info) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang','ru');
    await expect(page.getByRole('navigation',{name:'Ссылки проекта'})).toBeVisible();
    for (const version of versions) {
      await expect(page.locator(`a.card[href="./${version}/"]`)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({path:info.outputPath('picker-russian-mobile.png'),fullPage:true});
    await page.getByRole('link',{name:'English',exact:true}).click();
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await expect(page.getByRole('navigation',{name:'Project links'})).toBeVisible();
    await page.getByRole('link',{name:'Русский',exact:true}).click();
    await expect(page.locator('html')).toHaveAttribute('lang','ru');
  });
});
