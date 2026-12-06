const {test,expect}=require('@playwright/test');
const origin='http://127.0.0.1:3199',headers={Authorization:'Bearer mock_token'},aliceHeaders={Authorization:'Bearer alice_mock_token'};
async function login(page,version) {
  await page.goto(version+'/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
}
async function fault(request,path,body,status=200,count=4,extraHeaders={}) {
  const response=await request.post(origin+'/api/v1/_mock/faults',{data:{match:{path},effect:{type:'status',status,body,headers:extraHeaders},count}});
  expect(response.ok()).toBeTruthy();
  return (await response.json()).id;
}
for(const version of ['v3','v4']) {
  test(`${version} newer content and notifications have explicit server fallbacks`,async({page,request})=>{
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const post=await(await request.post(origin+'/api/v1/statuses',{headers,form:{status:version+' future content'}})).json();
    const alice=await(await request.get(origin+'/api/v1/accounts/verify_credentials',{headers:aliceHeaders})).json();
    const future={...post,quote:{state:'blocked_account',quoted_status:{...post,content:'SECRET QUOTE MUST NOT RENDER'}},content:'<p>Future content <img src=x onerror="window.compromised=true"></p>',media_attachments:[{id:'123',type:'future_media'}]};
    const notification={id:'119999999999999999',type:'future_notification',account:alice,created_at:new Date().toISOString(),status:future};
    const rules=[await fault(request,'/api/v1/timelines/home',[future]),await fault(request,'/api/v1/notifications',[notification])];
    try {
      await login(page,version);
      const row=page.locator('.status').filter({hasText:'Future content'});
      await expect(row).toContainText("This post is hidden because you've blocked @testuser.");
      await expect(row).toContainText("media this version can't show");
      await expect(row.getByRole('link',{name:'View it on your server',exact:true})).toHaveAttribute('href',origin+'/@testuser/'+post.id);
      await expect(page.locator('.notification--server-only')).toContainText("notification this version can't show");
      await expect(page.locator('.notification--server-only a')).toHaveAttribute('href',origin+'/notifications');
      await expect(page.getByText('SECRET QUOTE MUST NOT RENDER')).toHaveCount(0);
      expect(await page.evaluate(()=>window.compromised)).toBeUndefined();
      expect(errors).toEqual([]);
    } finally {for(const id of rules) await request.delete(origin+'/api/v1/_mock/faults/'+id);}
  });
  test(`${version} rate limits preserve drafts and block premature retries`,async({page,request})=>{
    await page.clock.install();
    await login(page,version);
    const draft=page.locator('.compose-form textarea').last();
    const text=version+' rate limited '+Date.now();
    await draft.fill(text);
    let writes=0;page.on('request',r=>{if(r.method()==='POST'&&r.url()===origin+'/api/v1/statuses') writes++;});
    const rule=await fault(request,'/api/v1/statuses',{error:'Slow down'},429,1,{'Retry-After':'60'});
    try {
      const failed=page.waitForResponse(r=>r.status()===429);
      await draft.press('Control+Enter');
      await failed;
      await expect(draft).toHaveValue(text);
      await expect(page.locator('.notification-bar')).toContainText(['asked us to slow down']);
      await page.clock.fastForward(59000);
      await draft.press('Control+Enter');
      await expect(draft).toHaveValue(text);
      expect(writes).toBe(1);
      await page.clock.fastForward(2000);
      expect(writes).toBe(1); // No automatic retry of writes.
      const saved=page.waitForResponse(r=>r.url()===origin+'/api/v1/statuses'&&r.request().method()==='POST');
      await draft.press('Control+Enter');
      expect((await(await saved).json()).content).toContain(text);
      expect(writes).toBe(2);
    } finally {await request.delete(origin+'/api/v1/_mock/faults/'+rule);}
  });
  test(`${version} offline submission retains a draft for explicit retry`,async({page,context})=>{
    await login(page,version);
    const draft=page.locator('.compose-form textarea').last(),text=version+' offline '+Date.now();
    await draft.fill(text);
    await context.setOffline(true);
    const failed=page.waitForEvent('requestfailed',r=>r.url()===origin+'/api/v1/statuses');
    await draft.press('Control+Enter');await failed;
    await expect(draft).toHaveValue(text);
    await context.setOffline(false);
    const saved=page.waitForResponse(r=>r.url()===origin+'/api/v1/statuses'&&r.request().method()==='POST');
    await draft.press('Control+Enter');
    expect((await(await saved).json()).content).toContain(text);
  });
  test(`${version} original follow requests authorize and reject`,async({page,request})=>{
    const mine=await(await request.patch(origin+'/api/v1/accounts/update_credentials',{headers,form:{locked:true}})).json();
    const accounts=[];
    for(const token of ['alice_mock_token','bob_mock_token']) {
      const auth={Authorization:'Bearer '+token};
      const account=await(await request.get(origin+'/api/v1/accounts/verify_credentials',{headers:auth})).json();
      accounts.push(account);
      await request.post(origin+'/api/v1/accounts/'+mine.id+'/unfollow',{headers:auth});
      await request.post(origin+'/api/v1/accounts/'+mine.id+'/follow',{headers:auth});
    }
    try {
      await login(page,version);await page.goto(version+'/#/follow_requests');
      for(const [index,label] of [[0,'Authorize'],[1,'Reject']]) {
        const row=page.locator('.account-authorize__wrapper').filter({hasText:accounts[index].display_name});
        await expect(row).toBeVisible();
        await row.getByRole('button',{name:label,exact:true}).click();
        await expect(row).toHaveCount(0);
      }
      const relationships=await(await request.get(origin+'/api/v1/accounts/relationships',{headers,params:{'id[]':accounts[0].id}})).json();
      expect(relationships[0].followed_by).toBe(true);
      expect((await(await request.get(origin+'/api/v1/follow_requests',{headers})).json())).toHaveLength(0);
    } finally {
      await request.patch(origin+'/api/v1/accounts/update_credentials',{headers,form:{locked:false}});
      for(const token of ['alice_mock_token','bob_mock_token']) await request.post(origin+'/api/v1/accounts/'+mine.id+'/unfollow',{headers:{Authorization:'Bearer '+token}});
    }
  });
}
for(const version of ['v3','v4']) test(`${version} original list membership controls persist`,async({page,request})=>{
  const alice=await(await request.get(origin+'/api/v1/accounts/verify_credentials',{headers:aliceHeaders})).json();
  await request.post(origin+'/api/v1/accounts/'+alice.id+'/follow',{headers});
  const list=await(await request.post(origin+'/api/v1/lists',{headers,form:{title:version+' members'}})).json();
  try {
    await login(page,version);await page.goto(version+'/#/timelines/list/'+list.id);
    await page.getByRole('region',{name:list.title,exact:true}).getByRole('button',{name:'Show settings',exact:true}).click();
    await page.getByRole('button',{name:/Edit list/}).click();
    const dialog=page.getByRole('dialog');
    await dialog.getByPlaceholder('Search among people you follow').fill('alice');
    await dialog.getByPlaceholder('Search among people you follow').press('Enter');
    await dialog.getByRole('button',{name:'Add to list',exact:true}).click();
    await expect.poll(async()=>(await(await request.get(origin+'/api/v1/lists/'+list.id+'/accounts',{headers})).json()).map(a=>a.id)).toContain(alice.id);
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await page.getByRole('button',{name:/Edit list/}).click();
    await page.getByRole('dialog').locator('.list-editor__accounts').getByRole('button',{name:'Remove from list',exact:true}).click();
    await expect.poll(async()=>(await(await request.get(origin+'/api/v1/lists/'+list.id+'/accounts',{headers})).json()).length).toBe(0);
  } finally {
    await request.delete(origin+'/api/v1/lists/'+list.id,{headers});
    await request.post(origin+'/api/v1/accounts/'+alice.id+'/unfollow',{headers});
  }
});
