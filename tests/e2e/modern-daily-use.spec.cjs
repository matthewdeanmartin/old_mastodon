const {test, expect} = require('@playwright/test');
const { skipUntilMockLockFixed } = require('./mock-lock.cjs');
const origin = 'http://127.0.0.1:3199';
const headers = {Authorization:'Bearer mock_token'};
const aliceHeaders = {Authorization:'Bearer alice_mock_token'};

for (const version of ['v3','v4']) {
test.describe(version,()=>{
async function login(page) {
  await page.goto(version+'/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
}
async function post(request, text, auth = headers) {
  const response = await request.post(`${origin}/api/v1/statuses`,{headers:auth,form:{status:text}});
  expect(response.ok()).toBeTruthy();
  return response.json();
}
async function status(request, id) {
  return (await request.get(`${origin}/api/v1/statuses/${id}`,{headers})).json();
}

test('original reply, CW, privacy and keyboard submission reach the server', async ({page,request}) => {
  const parentText = 'Reply parent '+Date.now();
  const parent = await post(request,parentText);
  expect(BigInt(parent.id)).toBeGreaterThan(BigInt(Number.MAX_SAFE_INTEGER));
  await login(page);
  const row = page.locator('.status').filter({hasText:parentText}).first();
  await row.getByRole('button',{name:'Reply',exact:true}).click();
  await expect(page.locator('.reply-indicator').filter({hasText:parentText})).toBeVisible();
  await page.getByRole('button',{name:'Add content warning'}).click();
  await page.getByPlaceholder('Write your warning here').fill('Plot details');
  await page.getByRole('button',{name:'Change post privacy'}).click();
  await page.getByRole('option').filter({hasText:'Unlisted'}).click();
  const text = 'A keyboard reply '+Date.now();
  await page.getByPlaceholder("What's on your mind?").fill(text);
  const submitted = page.waitForResponse(r=>r.url()===`${origin}/api/v1/statuses` && r.request().method()==='POST');
  await page.getByPlaceholder("What's on your mind?").press('Control+Enter');
  const reply = await (await submitted).json();
  expect(reply.in_reply_to_id).toBe(parent.id);
  expect(reply.spoiler_text).toBe('Plot details');
  expect(reply.visibility).toBe('unlisted');
  expect(reply.content).toContain(text);
  await page.goto(`${version}/#/@testuser/${reply.id}`);
  await expect(page.locator('.detailed-status')).toContainText('Plot details');
  await page.locator('.detailed-status').getByRole('button',{name:/show more/i}).click();
  await expect(page.locator('.detailed-status')).toContainText(text);
  await expect(page.locator('.column').filter({has:page.locator('.detailed-status')}).locator('.status').filter({hasText:parentText})).toBeVisible();
});

test('original timeline pagination loads older statuses with exact string IDs', async ({page,request}) => {
  const prefix = 'Pagination '+Date.now();
  const items = [];
  for (let i=0; i<25; i++) items.push(await post(request,`${prefix} item ${i}`));
  await login(page);
  const home = page.getByRole('region',{name:'Home',exact:true});
  await expect(home.getByText(`${prefix} item 24`,{exact:true})).toBeVisible();
  const older = page.waitForResponse(r=>r.url().includes('/api/v1/timelines/home?') && r.url().includes('max_id='),{timeout:20000});
  await home.locator('.scrollable').evaluate(element=>{element.scrollTop=element.scrollHeight;});
  const response = await older;
  const lastId = new URL(response.url()).searchParams.get('max_id');
  expect(items.map(item=>item.id)).toContain(lastId);
  await expect(home.getByText(`${prefix} item 0`,{exact:true})).toBeAttached();
});

test('original favourite and boost buttons persist and undo', async ({page,request}) => {
  const text = 'Actions '+Date.now();
  const item = await post(request,text,aliceHeaders);
  await login(page);
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  const row = page.locator('.column').filter({has:page.locator('.column-header').filter({hasText:'Local timeline'})}).locator('.status').filter({hasText:text}).first();
  await row.getByRole('button',{name:'Favourite',exact:true}).click();
  await expect.poll(async()=>(await status(request,item.id)).favourited).toBe(true);
  await row.getByRole('button',{name:'Boost',exact:true}).click();
  await expect.poll(async()=>(await status(request,item.id)).reblogged).toBe(true);
  await row.getByRole('button',{name:'Favourite',exact:true}).click();
  await row.getByRole('button',{name:'Unboost',exact:true}).click();
  await expect.poll(async()=>(await status(request,item.id)).favourited).toBe(false);
  await expect.poll(async()=>(await status(request,item.id)).reblogged).toBe(false);
});

test('search opens original profile and follow, mute and block controls work', async ({page,request}) => {
  await login(page);
  const searchResponse = page.waitForResponse(r=>r.url().includes('/api/v2/search?'));
  await page.getByPlaceholder(/Search/).fill('alice');
  await page.getByPlaceholder(/Search/).press('Enter');
  const results = await (await searchResponse).json();
  const alice = results.accounts.find(a=>a.username==='alice');
  expect(alice).toBeTruthy();
  await page.locator('.search-results a.account__display-name').filter({hasText:'Alice Example'}).click();
  await expect(page.locator('.account__header')).toContainText('@alice');
  const relationship = async () => (await (await request.get(`${origin}/api/v1/accounts/relationships?id[]=${alice.id}`,{headers})).json())[0];
  await page.locator('.account__header').getByRole('button',{name:'Follow',exact:true}).click();
  await expect.poll(async()=>(await relationship()).following).toBe(true);
  await page.locator('.account__header').getByRole('button',{name:'Unfollow',exact:true}).click();
  await expect.poll(async()=>(await relationship()).following).toBe(false);
  for (const [action,field] of [['Mute','muting'],['Block','blocking']]) {
    await page.locator('.account__header').getByRole('button',{name:'Menu',exact:true}).click();
    await page.getByRole('button',{name:`${action} @alice`,exact:true}).click();
    await page.getByRole('button',{name:action,exact:true}).click();
    await expect.poll(async()=>(await relationship())[field]).toBe(true);
    await page.locator('.account__header').getByRole('button',{name:'Menu',exact:true}).click();
    await page.locator('.dropdown-menu').getByRole('button',{name:`Un${action.toLowerCase()} @alice`,exact:true}).click();
    await expect.poll(async()=>(await relationship())[field]).toBe(false);
  }
});

test('current media upload and removal do not corrupt original composer text', async ({page,request}) => {
  await login(page);
  const text = 'Photo without null '+Date.now();
  await page.getByPlaceholder("What's on your mind?").fill(text);
  const file = {name:'pixel.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhWQAAAAASUVORK5CYII=','base64')};
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.locator('.compose-form__upload-thumbnail')).toBeVisible();
  await expect(page.getByPlaceholder("What's on your mind?")).toHaveValue(text);
  await page.locator('.compose-form__upload').hover();
  await page.locator('.compose-form__upload').getByRole('button',{name:/Delete/}).click();
  await expect(page.locator('.compose-form__upload-thumbnail')).toHaveCount(0);
  await expect(page.getByPlaceholder("What's on your mind?")).toHaveValue(text);
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.locator('.compose-form__upload-thumbnail')).toBeVisible();
  const submitted = page.waitForResponse(r=>r.url()===`${origin}/api/v1/statuses` && r.request().method()==='POST');
  await page.getByPlaceholder("What's on your mind?").press('Control+Enter');
  await page.getByRole('dialog').getByRole('button',{name:'Post anyway'}).click();
  const item = await (await submitted).json();
  expect(item.media_attachments).toHaveLength(1);
  expect((await status(request,item.id)).content).toContain(text);
  await expect(page.locator('.status').filter({hasText:text}).locator('.media-gallery')).toBeVisible();
});

test('polling refreshes local timeline and notifications without reloading', async ({page,request}) => {
  await page.clock.install();
  await login(page);
  const target = version+' notification target '+Date.now();
  const mine = await post(request,target);
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  await expect(page.locator('.column-header').filter({hasText:'Local timeline'})).toBeVisible();
  const text = 'Arrived after navigation '+Date.now();
  await post(request,text,aliceHeaders);
  await request.post(`${origin}/api/v1/statuses/${mine.id}/favourite`,{headers:aliceHeaders});
  await page.clock.fastForward(21000);
  await expect(page.getByText(text,{exact:true})).toBeVisible();
  await expect(page.locator('.notification').filter({hasText:target}).filter({hasText:'Alice Example'})).toContainText('favourited your post');
});

test('a failed post keeps the draft and original error notice', async ({page}) => {
  skipUntilMockLockFixed(test); // See ./mock-lock.cjs
  await login(page);
  // Exercise a real mock-server rejection via a revoked token.
  const session = await page.evaluate(version=>JSON.parse(sessionStorage.getItem('old-mastodon:'+version+':session')),version);
  await page.request.post(`${origin}/oauth/revoke`,{form:{token:session.token}});
  const text = 'Draft survives an expired session';
  await page.getByPlaceholder("What's on your mind?").fill(text);
  const failed = page.waitForResponse(r=>r.url()===`${origin}/api/v1/statuses` && r.request().method()==='POST');
  await page.getByPlaceholder("What's on your mind?").press('Control+Enter');
  expect((await failed).status()).toBe(401);
  await expect(page.getByPlaceholder("What's on your mind?")).toHaveValue(text);
  await expect(page.locator('.notification-bar').first()).toBeVisible();
});

});
}
