const {test,expect}=require('@playwright/test');
const origin='http://127.0.0.1:3199';
async function login(page) {
  await page.goto('v3/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
}
test('v3 original composer posts and opens a persistent status route',async({page,request})=>{
  await login(page);
  const text='Original v3 composer '+Date.now();
  await page.getByPlaceholder("What's on your mind?").fill(text);
  const submitted=page.waitForResponse(r=>r.url()===origin+'/api/v1/statuses'&&r.request().method()==='POST');
  await page.getByPlaceholder("What's on your mind?").press('Control+Enter');
  const item=await(await submitted).json();
  expect(item.id.length).toBeGreaterThan(16);
  await expect(page.getByRole('region',{name:'Home',exact:true}).getByText(text,{exact:true})).toBeVisible();
  const persisted=await(await request.get(origin+'/api/v1/statuses/'+item.id,{headers:{Authorization:'Bearer mock_token'}})).json();
  expect(persisted.content).toContain(text);
  await page.goto('v3/#/@testuser/'+item.id);
  await expect(page.locator('.detailed-status')).toContainText(text);
  await page.reload();
  await expect(page.locator('.detailed-status')).toContainText(text);
});
test('v3 original modal supports browser Back and logout confirmation',async({page})=>{
  await login(page);
  const route=page.url();
  await page.getByRole('link',{name:'Logout',exact:true}).first().click();
  await expect(page.getByRole('dialog')).toContainText('Are you sure you want to log out?');
  await page.goBack();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(route);
  await page.getByRole('link',{name:'Logout',exact:true}).first().click();
  await page.getByRole('dialog').getByRole('button',{name:'Log out',exact:true}).click();
  await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
});
for(const version of ['v2','v3','v4']) {
  test(`${version} old read-only session requests fresh authorization`,async({page})=>{
    await page.goto(version+'/');
    await page.evaluate(({version,origin})=>sessionStorage.setItem('old-mastodon:'+version+':session',JSON.stringify({origin,token:'mock_token',scope:'read'})),{version,origin});
    await page.reload();
    await expect(page.getByRole('alert')).toContainText('Sign in again to authorize');
    await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeEnabled();
  });
}
