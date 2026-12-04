const {test,expect}=require('@playwright/test');
const origin='http://127.0.0.1:3199';
for (const version of ['v2','v3','v4']) {
  test(`${version} original application, navigation and layout modes`,async({page,request},info)=>{
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const text=`Original ${version} application`;
    await request.post(origin+'/api/v1/statuses',{headers:{Authorization:'Bearer mock_token'},form:{status:text}});
    await page.goto(version+'/');
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button',{name:'Sign in',exact:true}).click();
    await page.getByRole('button',{name:/testuser/i}).click();
    await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
    await expect(page.locator('.standalone')).toHaveCount(0);
    await expect(page.locator('.drawer')).toBeVisible();
    await expect(page.getByText(text,{exact:true}).first()).toBeVisible();
    await page.screenshot({path:info.outputPath(`${version}-original-deck.png`),fullPage:version !== 'v4',animations:'disabled'});
    await page.getByRole('link',{name:'Local timeline',exact:true}).first().click();
    await expect(page.locator('.column-header').filter({hasText:'Local timeline'})).toBeVisible();
    await page.reload();
    await expect(page.locator('.column-header').filter({hasText:'Local timeline'})).toBeVisible();
    await expect(page.getByText(text,{exact:true}).first()).toBeVisible();
    // Layout is chosen in Client settings (the footer links there).
    const layout=async value=>{
      const back=page.url();
      await page.goto('settings/?from='+version);
      await page.getByLabel('Layout').selectOption(value);
      await page.goto(back);
    };
    await layout('single');
    await expect(page.locator('.navigation-panel')).toBeVisible();
    await expect(page.locator('.drawer')).toHaveCount(0);
    await page.locator('.navigation-panel').getByRole('link',{name:/Home$/}).click();
    await expect(page.getByText(text,{exact:true}).first()).toBeVisible();
    await page.screenshot({path:info.outputPath(`${version}-original-single.png`),fullPage:version !== 'v4',animations:'disabled'});
    await layout('advanced');
    await expect(page.locator('.drawer')).toBeVisible();
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator('.drawer')).toHaveCount(0);
    await expect(page.getByText(text,{exact:true}).first()).toBeVisible();
    await page.screenshot({path:info.outputPath(`${version}-original-mobile.png`),fullPage:version !== 'v4',animations:'disabled'});
    expect(errors).toEqual([]);
  });
}
