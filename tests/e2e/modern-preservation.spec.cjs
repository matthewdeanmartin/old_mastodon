const {test,expect}=require('@playwright/test');
async function login(page,version) {
  await page.goto(version+'/');
  await page.getByLabel('Your Mastodon server').fill('http://127.0.0.1:3199');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByRole('button',{name:/testuser/i}).click();
  await expect(page.getByPlaceholder("What's on your mind?")).toBeVisible();
}
for(const version of ['v3','v4']) {
test(version+' original columns retain pinning and order',async({page},info)=>{
  await page.setViewportSize({width:1600,height:900});
  await login(page,version);
  await page.getByRole('link',{name:/Local timeline$/}).first().click();
  const column=page.getByRole('region',{name:'Local timeline',exact:true});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/Pin$/}).click();
  await page.getByRole('link',{name:'Getting started',exact:true}).first().click();
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:'Move column to the left'}).click();
  await page.reload();
  const headings=page.locator('.columns-area > .column > .column-header__wrapper > .column-header > button:first-child');
  await expect(headings.first()).toBeVisible();
  expect(await headings.evaluateAll(nodes=>nodes.slice(0,3).map(node=>node.textContent.trim()))).toEqual(['Home','Local timeline','Notifications']);
  await page.screenshot({path:info.outputPath(version+'-original-pinned-columns.png'),fullPage:true,animations:'disabled'});
  await column.getByRole('button',{name:'Show settings'}).click();
  await column.getByRole('button',{name:/Unpin$/}).click();
  await page.reload();
  await expect(column).toHaveCount(0);
});

test(version+' original emoji picker inserts an emoji and keyboard shortcuts open',async({page})=>{
  await login(page,version);
  await page.getByRole('button',{name:'Insert emoji'}).click();
  const picker=page.locator('.emoji-mart');
  await expect(picker).toBeVisible();
  await picker.locator('.emoji-mart-category-list button').first().click();
  await expect(page.getByPlaceholder("What's on your mind?")).not.toHaveValue('');
  await page.getByPlaceholder("What's on your mind?").fill('');
  await page.getByRole('link',{name:version==='v4'?'Keyboard shortcuts':'Hotkeys',exact:true}).click();
  await expect(page).toHaveURL(/#\/keyboard-shortcuts$/);
  await expect(page.locator('.keyboard-shortcuts')).toBeVisible();
});

}
