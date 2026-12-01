const {test,expect}=require('@playwright/test');
for (const version of ['v1','v2','v3','v4']) for (const host of ['127.0.0.1','localhost']) {
  test(`${version} server-only links use ${host}, without private Rails requests`,async({page,request})=>{
    const origin=`http://${host}:3199`;
    const privateRequests=[];
    page.on('request',r=>{if(new URL(r.url()).pathname.startsWith('/api/web/')) privateRequests.push(r.url());});
    const text=`Server handoff ${version} ${host} ${Date.now()}`;
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer mock_token'},form:{status:text}});
    await page.goto(version+'/');
    await page.getByLabel('Instance').fill(origin);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByRole('button',{name:/testuser/i}).click();
    await expect(page.locator('.version-tools').getByRole('link',{name:'Visit your server for that',exact:true})).toHaveAttribute('href',origin+'/settings/preferences');
    await expect(page.getByRole('link',{name:/Edit profile.*Visit your server for that/}).first()).toHaveAttribute('href',origin+'/settings/profile');
    const row=page.locator('.status').filter({hasText:text});
    await row.getByRole('button',{name:'More',exact:true}).click();
    await page.getByRole('button',{name:'Embed',exact:true}).click();
    await expect(page.locator('.embed-modal').getByRole('link',{name:'Visit your server for that',exact:true})).toHaveAttribute('href',origin+'/');
    await page.locator('.embed-modal').getByRole('button',{name:'Close',exact:true}).click();
    const notifications=page.locator('.column').filter({has:page.locator('.column-header').filter({hasText:'Notifications'})});
    await notifications.getByRole('button',{name:'Show settings',exact:true}).click();
    await expect(notifications.getByRole('link',{name:/Push notifications and sounds.*Visit your server for that/})).toHaveAttribute('href',origin+'/settings/preferences/notifications');
    expect(privateRequests).toEqual([]);
  });
}
