const {test,expect}=require('@playwright/test');
const { skipUntilMockLockFixed } = require('./mock-lock.cjs');
const origin='http://127.0.0.1:3199',headers={Authorization:'Bearer mock_token'};
async function login(page,version) {
  await page.addInitScript(()=>{
    const Native=window.WebSocket;
    window.streams=[];
    window.WebSocket=class extends Native {
      constructor(url,protocols) {
        super(url,protocols);
        const entry={socket:this,url:String(url),authenticated:typeof protocols==='string' && protocols.length>0,closed:false};
        this.addEventListener('close',()=>{entry.closed=true;});
        window.streams.push(entry);
      }
    };
  });
  await page.goto(version+'/');
  await page.getByLabel('Your Mastodon server').fill(origin);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
}
async function connected(page,channel) {
  await expect.poll(()=>page.evaluate(channel=>window.streams.some(s=>new URL(s.url).searchParams.get('stream')===channel&&s.socket.readyState===1),channel)).toBe(true);
}
test('v1 reopening a column queues catch-up behind an in-flight HTTP page',async({page,request})=>{
  let release,held=false,captured=false;
  const gate=new Promise(resolve=>{release=resolve;});
  await page.route('**/api/v1/timelines/public?*',async route=>{
    if(held) return route.continue();
    held=true;
    const response=await route.fetch(); // Snapshot taken before the missing post.
    captured=true;
    await gate;
    await route.fulfill({response});
  });
  try {
    await login(page,'v1');
    await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
    await connected(page,'public:local');
    await expect.poll(()=>captured).toBe(true);
    await page.getByRole('link',{name:'Getting started',exact:true}).first().click();
    await expect.poll(()=>page.evaluate(()=>window.streams.filter(s=>new URL(s.url).searchParams.get('stream')==='public:local').every(s=>s.closed))).toBe(true);
    const text='v1 pending page catch-up '+Date.now();
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer alice_mock_token'},form:{status:text}});
    await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
    await connected(page,'public:local');
    const column=page.locator('.column').filter({has:page.locator('.column-header').filter({hasText:'Local timeline'})});
    const newer=text+' after reconnect';
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer alice_mock_token'},form:{status:newer}});
    await expect(column.locator('.status').filter({hasText:newer})).toBeVisible();
    release();
    // A newer live arrival must not move the queued refresh past the gap.
    await expect(column.locator('.status').filter({hasText:text}).filter({hasNotText:'after reconnect'})).toBeVisible();
  } finally {release();}
});
for(const version of ['v1','v2','v3','v4']) {
  test(`${version} real stream updates, edits, deletes, reconnects and unsubscribes`,async({page,request})=>{
    skipUntilMockLockFixed(test); // See ./mock-lock.cjs
    await login(page,version);
    await connected(page,'user');
    const text=version+' streamed '+Date.now();
    const item=await(await request.post(origin+'/api/v1/statuses',{headers,form:{status:text}})).json();
    const row=page.locator('.status').filter({hasText:text});
    await expect(row).toBeVisible();
    await request.put(origin+'/api/v1/statuses/'+item.id,{headers,form:{status:text+' edited'}});
    await expect(row).toContainText(text+' edited');
    await request.delete(origin+'/api/v1/statuses/'+item.id,{headers});
    await expect(row).toHaveCount(0);
    await page.evaluate(()=>window.streams.find(s=>s.socket.readyState===1).socket.close());
    const gap=version+' gap '+Date.now();
    await request.post(origin+'/api/v1/statuses',{headers,form:{status:gap}});
    await expect.poll(()=>page.evaluate(()=>window.streams.length)).toBeGreaterThan(1);
    await connected(page,'user');
    await expect(page.locator('.status').filter({hasText:gap})).toBeVisible();
    await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
    await connected(page,'public:local');
    const local=version+' local event '+Date.now();
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer alice_mock_token'},form:{status:local}});
    await expect(page.locator('.column').filter({has:page.locator('.column-header').filter({hasText:'Local timeline'})}).locator('.status').filter({hasText:local})).toBeVisible();
    await page.getByRole('link',{name:'Getting started',exact:true}).first().click();
    await expect.poll(()=>page.evaluate(()=>window.streams.filter(s=>new URL(s.url).searchParams.get('stream')==='public:local').every(s=>s.socket.readyState===3))).toBe(true);
    const away=version+' while column closed '+Date.now();
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer alice_mock_token'},form:{status:away}});
    await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
    await connected(page,'public:local');
    await expect(page.locator('.column').filter({has:page.locator('.column-header').filter({hasText:'Local timeline'})}).locator('.status').filter({hasText:away})).toBeVisible();
    expect(await page.evaluate(()=>window.streams.every(s=>s.authenticated&&!new URL(s.url).searchParams.has('access_token')))).toBe(true);
    await page.getByRole('link',{name:'Logout',exact:true}).first().click();
    if(['v3','v4'].includes(version)) await page.getByRole('dialog').getByRole('button',{name:'Log out',exact:true}).click();
    await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible();
  });
  test(`${version} unavailable streaming falls back to polling`,async({page,request})=>{
    skipUntilMockLockFixed(test); // See ./mock-lock.cjs
    await page.clock.install();
    await page.routeWebSocket(/\/api\/v1\/streaming/,socket=>socket.close());
    await login(page,version);
    await expect.poll(()=>page.evaluate(()=>window.streams.some(s=>s.closed))).toBe(true);
    const text=version+' fallback '+Date.now();
    await request.post(origin+'/api/v1/statuses',{headers,form:{status:text}});
    await page.clock.fastForward(22000);
    await expect(page.locator('.status').filter({hasText:text})).toBeVisible();
  });
  test(`${version} streaming payload fixtures are sanitized and unknown notifications remain usable`,async({page,request})=>{
    // Conformance frames use a real mock status. The pinned mock cannot emit
    // arbitrary future notification types or malformed frames on its own.
    let stream;
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.routeWebSocket(/\/api\/v1\/streaming/,socket=>{stream=socket;});
    const initialHome=page.waitForResponse(response=>response.url().includes('/api/v1/timelines/home') && response.request().method()==='GET');
    await login(page,version);await initialHome;await connected(page,'user');
    await page.waitForLoadState('networkidle'); // Finish the real initial snapshot before sending a deliberately different fixture.
    const post=await(await request.post(origin+'/api/v1/statuses',{headers,form:{status:version+' frame fixture'}})).json();
    stream.send('not json');
    stream.send(JSON.stringify({event:'update',payload:'null'}));
    stream.send(JSON.stringify({event:'update',payload:'not json'}));
    stream.send(JSON.stringify({event:'update',payload:JSON.stringify({...post,content:'<p>Sanitized stream fixture</p><img src=x onerror="window.compromised=true">'})}));
    await expect(page.locator('.status').filter({hasText:'Sanitized stream fixture'})).toBeVisible();
    stream.send(JSON.stringify({event:'notification',payload:JSON.stringify({id:'119999999999999998',type:'future_notification',account:post.account,created_at:new Date().toISOString()})}));
    // The newest notification is listed first.
    await expect(page.locator('.notification--server-only').filter({hasText:"notification this version can't show"}).first()).toBeVisible();
    expect(await page.evaluate(()=>window.compromised)).toBeUndefined();
    expect(errors).toEqual([]);
  });
}
