const {test,expect}=require('@playwright/test');
const origin='http://127.0.0.1:3199';
async function login(page) {
  await page.goto('v2/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
}
test('v2 original poll composer and voting controls use current poll endpoints',async({page,request},info)=>{
  await login(page);
  const text='Original v2 poll '+Date.now();
  await page.getByPlaceholder("What's on your mind?").fill(text);
  await page.getByRole('button',{name:'Add a poll'}).click();
  await page.getByPlaceholder('Choice 1').fill('Tea');
  await page.getByPlaceholder('Choice 2').fill('Coffee');
  await page.locator('.compose-form__poll-wrapper select').selectOption('3600');
  const submitted=page.waitForResponse(r=>r.url()===origin+'/api/v1/statuses'&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Toot!',exact:true}).click();
  const own=await(await submitted).json();
  expect(own.poll.options.map(o=>o.title)).toEqual(['Tea','Coffee']);
  await expect(page.locator('.status').filter({hasText:text}).locator('.poll')).toBeVisible();
  const response=await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer alice_mock_token'},data:{status:'A vote for v2 '+Date.now(),poll:{options:['Summer','Winter'],expires_in:3600}}});
  expect(response.ok()).toBeTruthy();
  const other=await response.json();
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  const row=page.locator('.status').filter({hasText:'A vote for v2'});
  await row.locator('label').filter({hasText:'Summer'}).click();
  await row.getByRole('button',{name:'Vote',exact:true}).click();
  await expect.poll(async()=> (await(await request.get(origin+'/api/v1/polls/'+other.poll.id,{headers:{Authorization:'Bearer mock_token'}})).json()).own_votes).toEqual([0]);
  await expect(row.locator('.poll')).toContainText('100%');
  await page.screenshot({path:info.outputPath('v2-original-poll.png'),fullPage:true,animations:'disabled'});
});

test('v2 original attachment description editor saves alt text',async({page,request})=>{
  await login(page);
  await page.getByPlaceholder("What's on your mind?").fill('Photo with description');
  await page.locator('input[type=file]').setInputFiles({name:'pixel.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jhWQAAAAASUVORK5CYII=','base64')});
  await expect(page.locator('.compose-form__upload-thumbnail')).toBeVisible();
  await page.locator('.compose-form__upload').hover();
  const description=page.getByPlaceholder('Describe for the visually impaired');
  await description.fill('A tiny white square');
  const saved=page.waitForResponse(r=>r.url().includes('/api/v1/media/')&&r.request().method()==='PUT');
  await description.press('Tab');
  expect((await(await saved).json()).description).toBe('A tiny white square');
  const submitted=page.waitForResponse(r=>r.url()===origin+'/api/v1/statuses'&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Toot!',exact:true}).click();
  const item=await(await submitted).json();
  expect(item.media_attachments[0].description).toBe('A tiny white square');
  const persisted=await(await request.get(origin+'/api/v1/statuses/'+item.id,{headers:{Authorization:'Bearer mock_token'}})).json();
  expect(persisted.media_attachments[0].description).toBe('A tiny white square');
});

test('v2 original columns retain pinning and order',async({page},info)=>{
  await page.setViewportSize({width:1600,height:900});
  await login(page);
  await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
  const column=page.locator('.column').filter({has:page.getByRole('button',{name:'Local timeline',exact:true})});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/Pin$/}).click();
  await page.getByRole('link',{name:'Getting started',exact:true}).first().click();
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:'Move column to the left'}).click();
  await page.reload();
  const headings=page.locator('.columns-area > .column > .column-header__wrapper > .column-header > button:first-child');
  await expect(headings).toHaveCount(4);
  expect(await headings.evaluateAll(nodes=>nodes.map(node=>node.textContent.trim()))).toEqual(['Home','Local timeline','Notifications','Getting started']);
  await page.screenshot({path:info.outputPath('v2-original-pinned-columns.png'),fullPage:true,animations:'disabled'});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/Unpin$/}).click();
  await page.reload();
  await expect(column).toHaveCount(0);
});

test('v2 original emoji picker inserts an emoji and keyboard shortcuts open',async({page})=>{
  await login(page);
  await page.getByRole('button',{name:'Insert emoji'}).click();
  const picker=page.locator('.emoji-mart');
  await expect(picker).toBeVisible();
  await picker.locator('.emoji-mart-category-list button').first().click();
  await expect(page.getByPlaceholder("What's on your mind?")).not.toHaveValue('');
  await page.getByPlaceholder("What's on your mind?").fill('');
  await page.getByRole('link',{name:'Hotkeys',exact:true}).click();
  await expect(page).toHaveURL(/#\/keyboard-shortcuts$/);
  await expect(page.locator('.keyboard-shortcuts')).toBeVisible();
});
