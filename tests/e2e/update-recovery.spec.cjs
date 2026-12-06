const { test, expect } = require('@playwright/test');
const { readFileSync } = require('node:fs');
const server = 'http://127.0.0.1:3199';

async function makePost(request) {
  const response = await request.post(server + '/api/v1/statuses', {
    headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: 'Testing deployment recovery' },
  });
  return (await response.json()).id;
}

async function signIn(page, version) {
  await page.goto(version + '/?layout=advanced');
  await page.getByLabel('Your Mastodon server').fill(server);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.getByRole('button', { name: /testuser/i }).click();
  const editor = page.locator('.compose-form textarea').last();
  await expect(editor).toBeVisible();
  return editor;
}

test('each historical entry loads recovery before its app, with v5 excluded', () => {
  for (const version of ['v0', 'v3', 'v4', 'v4.7', 'v5']) {
    const html = readFileSync(`dist/${version}/index.html`, 'utf8');
    const first = html.match(/<script\b[^>]*>/)[0];
    if (version === 'v5') expect(html).not.toContain('update-recovery');
    else expect(first).toContain('../update-recovery.js');
  }
});

test('a persistent entry 404 reloads once, then lets the reader retry at the same URL', async ({ page }) => {
  const path = 'v3/?check=1#/home';
  let attempts = 0;
  await page.route('**/v3/app.js', route => {
    attempts++;
    return attempts <= 2 ? route.fulfill({ status: 404 }) : route.continue();
  });
  await page.goto(path);
  const notice = page.locator('.old-mastodon-update');
  await expect(notice.getByRole('button', { name: 'Reload' })).toBeVisible();
  expect(attempts).toBe(2);
  expect(page.url()).toContain(path);
  await notice.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  expect(attempts).toBe(3);
});

for (const version of ['v4.7']) {
  test(version + ' keeps a draft editable when a lazy route disappears', async ({ page, request }) => {
    const id = await makePost(request);
    const editor = await signIn(page, version);
    await editor.fill('An unfinished post');
    let failed;
    await page.route(url => url.pathname.includes('/' + version + '/') && url.pathname.endsWith('.js'), route => {
      if (failed) return route.continue();
      failed = route.request().url();
      return route.fulfill({ status: 404 });
    });
    let navigations = 0;
    page.on('request', r => { if (r.isNavigationRequest() && r.frame() === page.mainFrame()) navigations++; });
    await page.evaluate(id => { location.hash = '/@alice/' + id; }, id);
    const notice = page.locator('.old-mastodon-update');
    await expect(notice).toContainText('Finish or copy your draft');
    expect(failed).toBeTruthy();
    await notice.getByRole('button', { name: 'Dismiss' }).click();
    await expect(editor).toHaveValue('An unfinished post');
    await editor.fill('Still editable');
    expect(navigations).toBe(0);
  });
}

test('v4.7 opens the requested post after the deployed status chunk changes name', async ({ page, request }) => {
  const id = await makePost(request);
  let deployed = false;
  let missing = 0;
  // The previous route table names the removed file. The refreshed app gets the
  // current table. Retrying the old importer always returns a 404.
  await page.route('**/v4.7/assets/async-components-*.js', async route => {
    if (deployed) return route.continue();
    const response = await route.fetch();
    const body = (await response.text()).replace(/import\(`\.\/status-[\w-]+\.js`\)/g, 'import(`./status-PREVIOUS.js`)');
    await route.fulfill({ response, body });
  });
  await page.route('**/v4.7/assets/status-PREVIOUS.js', route => {
    missing++;
    return route.fulfill({ status: 404 });
  });
  await signIn(page, 'v4.7');
  deployed = true;
  let reloads = 0;
  page.on('request', req => { if (req.isNavigationRequest() && req.frame() === page.mainFrame()) reloads++; });
  await page.evaluate(id => { location.hash = '/@alice/' + id; }, id);
  await expect(page.locator('.detailed-status').first()).toContainText('Testing deployment recovery');
  expect(missing).toBe(1);
  expect(reloads).toBe(1);
  expect(page.url()).toContain('/@alice/' + id);
});

test('a transient v4.7 startup chunk failure restores the current route and session', async ({ page }) => {
  await page.goto('v4.7/');
  await page.evaluate(() => sessionStorage.setItem('old-mastodon:v4.7:session', JSON.stringify({
    origin: 'http://127.0.0.1:3199', token: 'mock_token', scope: 'read write follow', accountId: '1',
  })));
  let attempts = 0;
  await page.route('**/v4.7/assets/polyfills-*.js', route => ++attempts === 1 ? route.fulfill({ status: 404 }) : route.continue());
  await page.goto('v4.7/?check=1#/home');
  await expect(page.locator('.compose-form textarea').last()).toBeVisible();
  expect(attempts).toBe(2);
  expect(page.url()).toContain('v4.7/?check=1#/home');
  expect(await page.evaluate(() => !!sessionStorage.getItem('old-mastodon:v4.7:session'))).toBe(true);
});

test('offline module failures wait, and ordinary fetch failures stay with their caller', async ({ page, context }) => {
  await page.goto('v4.7/');
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();
  expect(await page.evaluate(() => window.oldMastodonUpdate.recover(new TypeError('Failed to fetch')))).toBe(false);
  await context.setOffline(true);
  await page.evaluate(() => window.dispatchEvent(new PromiseRejectionEvent('unhandledrejection', {
    promise: Promise.resolve(), reason: new TypeError('error loading dynamically imported module'),
  })));
  const notice = page.locator('.old-mastodon-update');
  await expect(notice).toContainText('unavailable offline');
  await notice.getByRole('button', { name: 'Reload' }).click();
  await expect(notice).toContainText('unavailable offline');
  await context.setOffline(false);
  await notice.getByRole('button', { name: 'Reload' }).click();
  await expect(notice).toHaveCount(0);
});
