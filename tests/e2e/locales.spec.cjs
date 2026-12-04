const {test,expect}=require('@playwright/test');
const {readFileSync}=require('node:fs');
const catalogs=(version,locale)=>JSON.parse(readFileSync(`apps/${version}/frontend/mastodon/locales/${locale}.json`,'utf8'));
// Adapter translations may be partial; the app falls back to English per key.
const adapterLabel=(locale,id)=>{
  let translated={};
  try {translated=require(`../../apps/adapter-i18n/messages/${locale}.json`);} catch {}
  return translated[`old_mastodon.${id}`] ?? require('../../apps/adapter-i18n/messages/en.json')[`old_mastodon.${id}`];
};
const counts={v1:31,v2:56,v3:85,v4:88};
// The interface language for every version is chosen in Client settings (the
// page reloads with the choice); the footer links there.
async function chooseInSettings(page,version,locale,code) {
  await page.goto('settings/?from='+version);
  const reloaded=page.waitForEvent('load');
  await page.getByLabel(adapterLabel(locale,'language.label')).selectOption(code);
  await reloaded;
  await expect(page.locator('main select').first()).toHaveValue(code);
  await page.goto(version+'/');
}
test.use({locale:'ru-RU'});
async function login(page,version,locale='ru') {
  await page.goto(version+'/');
  await page.getByLabel(adapterLabel(locale,'sign_in.instance')).fill('http://127.0.0.1:3199');
  await page.getByRole('button',{name:adapterLabel(locale,'sign_in.submit'),exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
}
async function home(page,version,locale) {
  await expect(page.locator('html')).toHaveAttribute('lang',locale);
  await expect(page.locator('.column-header').filter({hasText:catalogs(version,locale)['column.home']}).first()).toBeVisible();
}
for(const version of Object.keys(counts)) {
  test(`${version} Russian browser preference and explicit language choice persist`,async({page},info)=>{
    const packs=[];page.on('request',request=>{if(/\/locales\/[^/]+\.js$/.test(request.url())) packs.push(request.url());});
    await login(page,version);await home(page,version,'ru');
    if(version==='v1') await page.goto(page.url().split('#')[0]+'#/getting-started');
    const footer=page.locator('.pages-version-links');
    await expect(footer.getByRole('link',{name:adapterLabel('ru','settings.title'),exact:true})).toHaveAttribute('href','../settings/?from='+version);
    await expect(footer.getByRole('link',{name:adapterLabel('ru','footer.other_versions'),exact:true})).toBeVisible();
    expect(packs.every(url=>url.endsWith('/ru.js'))).toBe(true);
    await page.screenshot({path:info.outputPath(version+'-russian.png'),animations:'disabled'});
    await chooseInSettings(page,version,'ru','en');
    await home(page,version,'en');await page.reload();await home(page,version,'en');
    await chooseInSettings(page,version,'en','');await home(page,version,'ru');
  });
  test(`${version} Arabic direction and Japanese interface use original catalogs`,async({page},info)=>{
    await page.goto(version+'/');
    await page.getByLabel(adapterLabel('ru','language.select')).selectOption('ar');
    await expect(page.locator('html')).toHaveAttribute('lang','ar');
    await login(page,version,'ar');await home(page,version,'ar');
    await expect(page.locator('html')).toHaveAttribute('dir','rtl');
    await expect(page.locator('body')).toHaveClass(/rtl/);
    await page.screenshot({path:info.outputPath(version+'-arabic.png'),animations:'disabled'});
    await chooseInSettings(page,version,'ar','ja');
    await home(page,version,'ja');
    await expect(page.locator('html')).toHaveAttribute('dir','ltr');
    await expect(page.locator('body')).not.toHaveClass(/rtl/);
  });
  test(`${version} preference order skips unsupported languages and matches a regional French locale`,async({page})=>{
    await page.addInitScript(()=>Object.defineProperty(navigator,'languages',{get:()=>['xx-ZZ','fr-CA','ru-RU']}));
    await login(page,version,'fr');
    await expect(page.locator('html')).toHaveAttribute('lang','fr-CA');
  });
  test(`${version} a missing language asset falls back without losing the login`,async({page})=>{
    await login(page,version);await home(page,version,'ru');
    await page.route('**/locales/ru.js',route=>route.abort());
    await page.reload();await home(page,version,'en');
    await expect(page.getByRole('status')).toContainText("That language couldn't be loaded");
    await page.unroute('**/locales/ru.js');
    await page.getByRole('button',{name:'Try again',exact:true}).first().click();await home(page,version,'ru');
  });
}
