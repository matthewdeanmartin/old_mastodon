const { test, expect } = require('@playwright/test');
const { readdirSync } = require('node:fs');
const versions = ['v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];

test('@smoke landing page explains the site and opens every version', async ({page}, info) => {
  // A short window, so a sign-in screen too tall to scroll fails here too, not
  // only where fonts render taller (it once broke v1, whose page body is fixed).
  await page.setViewportSize({width:1280, height:560});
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

  test('offers the browser language and remembers an explicit choice', async ({page}, info) => {
    await page.goto('./');
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await page.locator('#preferred-language').click();
    await expect(page).toHaveURL(/\/ru\/$/);
    await expect(page.locator('html')).toHaveAttribute('lang','ru');
    await expect(page.getByRole('heading',{name:'Выберите версию'})).toBeVisible();
    for (const version of versions) {
      await expect(page.locator(`.versions a[href="../${version}/"]`)).toBeVisible();
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
    await page.screenshot({path:info.outputPath('picker-russian-mobile.png'),fullPage:true});
    const language = page.locator('#site-language');
    await expect(language.locator('option[value="en"]')).toHaveCount(1);
    await language.selectOption('en');
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await expect(page.getByRole('heading',{name:'Pick a version'})).toBeVisible();
    // The landing choice carries into the apps.
    await page.goto('v4/');
    await expect(page.locator('html')).toHaveAttribute('lang','en');
    await page.goto('./');
    await page.locator('#site-language').selectOption('');
    await expect(page.locator('html')).toHaveAttribute('lang','ru');
  });
});

test('the full language picker fits a narrow viewport and reflects linked and saved choices', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('./?lang=my');
  await expect(page).toHaveURL(/\/my\/$/);
  const picker = page.locator('#site-language');
  const codes = readdirSync('site/messages').filter(file => file.endsWith('.json')).map(file => file.slice(0, -5)).sort();
  await expect(picker).toHaveValue('my');
  await expect(picker.locator('option[value="my"]')).toHaveText('မြန်မာ');
  expect(await picker.locator('option').evaluateAll(options => options.map(option => option.value).sort())).toEqual(['', ...codes]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await page.goto('./?lang=ml');
  await expect(picker).toHaveValue('ml');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await picker.selectOption('vi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await page.reload();
  await expect(picker).toHaveValue('vi');
});

test.describe('static public pages', () => {
  test.use({ javaScriptEnabled: false, locale: 'en-US' });
  test('the localized license link opens the complete license as a readable page', async ({ page }) => {
    const { readFileSync } = require('node:fs');
    const normalize = text => text.replace(/\s+/g, ' ').trim();
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('de/');
    const response = page.waitForResponse(res => res.url().endsWith('/agpl-3.0/') && res.request().isNavigationRequest());
    await page.locator('footer a[rel="license"]').click();
    expect((await response).headers()['content-type']).toContain('text/html');
    expect(normalize(await page.locator('#license-text').innerText())).toBe(normalize(readFileSync('LICENSE', 'utf8')));
    await expect(page.locator('#license-text h3')).toHaveCount(18);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  });
  test('Arabic picker, language links and comparison work without JavaScript @smoke', async ({ page }) => {
    await page.goto('ar/');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page.locator('.card')).toHaveCount(8);
    await page.locator('footer a[href="./versions/"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('.comparison figure')).toHaveCount(8);
    await page.locator('summary').click();
    await page.locator('a[hreflang="ja"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
    await page.locator('a[href="../#version-v4.3"]').click();
    await expect(page.locator(':target')).toHaveAttribute('data-preview', 'v4.3');
    await page.locator('footer a[href="../use-the-old-mastodon-interface/"]').click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});
