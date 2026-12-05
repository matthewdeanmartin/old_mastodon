const { test, expect } = require('@playwright/test');
const { readFile } = require('node:fs/promises');
const format = 'old-mastodon-preferences';
const upload = (page, data) => page.getByLabel('Import settings file').setInputFiles({
  name: 'settings.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)),
});

test('portable JSON round trip under a subpath with remoteStorage disabled @smoke', async ({ page, browser, baseURL }) => {
  const remoteRequests = [];
  page.on('request', request => {
    if (request.url().includes('remote-preferences') || new URL(request.url()).origin !== new URL(baseURL).origin) remoteRequests.push(request.url());
  });
  await page.goto('settings/?from=v4.7');
  await page.getByLabel('Layout').selectOption('advanced');
  await page.getByLabel('Appearance').selectOption('light');
  await page.evaluate(() => localStorage.setItem('old-mastodon:v4:session', 'private-session'));
  await expect(page.getByRole('button', { name: 'Connect storage' })).toHaveCount(0);
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export settings file' }).click();
  const file = await downloaded;
  const contents = await readFile(await file.path(), 'utf8');
  expect(contents).not.toContain('private-session');
  const backup = JSON.parse(contents);
  expect(backup).toMatchObject({ format, version: 1, layout: 'advanced', appearance: 'light' });
  expect(remoteRequests).toEqual([]);

  const other = await browser.newPage();
  await other.goto(new URL('settings/', baseURL).href);
  await upload(other, backup);
  await expect(other.getByText('Preferences imported.')).toBeVisible();
  await expect(other.getByLabel('Layout')).toHaveValue('advanced');
  await upload(other, { format, version: 1, appearance: null, future: {}, versionLanguages: { v9: 'de' }, web: { future: true } });
  await expect(other.getByLabel('Appearance')).toHaveValue('');
  await expect(other.getByLabel('Layout')).toHaveValue('advanced');
  await upload(other, { format, version: 2, layout: 'single' });
  await expect(other.getByText(/newer preferences format/)).toBeVisible();
  await upload(other, { format, version: 1, layout: 'single', web: { reduce_motion: 5 } });
  await expect(other.getByText(/Could not import this file/)).toBeVisible();
  await expect(other.getByLabel('Layout')).toHaveValue('advanced');
  await other.close();
});

const provider = 'https://storage.example.org';
async function enable(page, config = {}) {
  await page.route('**/old-mastodon.json', route => route.fulfill({ json: { hosted: false, remote_storage: true, ...config } }));
}

test('remoteStorage discovers the provider, syncs across devices and detects a conflict', async ({ page, browser, baseURL }) => {
  let document;
  let revision = 0;
  async function enter(device, layout) {
    await enable(device);
    await device.route(provider + '/**', async route => {
      const request = route.request();
      const url = new URL(request.url());
      const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'ETag' };
      if (url.pathname === '/.well-known/webfinger') {
        return route.fulfill({ headers, json: { subject: 'acct:tester@storage.example.org', links: [{
          rel: 'remotestorage', href: provider + '/storage/tester', type: 'draft-dejong-remotestorage-02',
          properties: { 'auth-endpoint': provider + '/authorize' },
        }] } });
      }
      if (url.pathname === '/authorize') {
        expect(url.searchParams.get('scope')).toContain('old-mastodon:rw');
        const back = new URL(url.searchParams.get('redirect_uri'));
        expect(back.href).toBe(baseURL + 'settings/');
        expect(url.searchParams.get('state')).toBeTruthy();
        back.hash = new URLSearchParams({ access_token: 'test-token', state: url.searchParams.get('state') }).toString();
        return route.fulfill({ status: 302, headers: { location: back.href } });
      }
      expect(url.pathname).toBe('/storage/tester/old-mastodon/preferences.json');
      expect(request.headers().authorization).toBe('Bearer test-token');
      if (request.method() === 'PUT') {
        const condition = document ? request.headers()['if-match'] : request.headers()['if-none-match'];
        expect(condition).toBe(document ? '"' + revision + '"' : '*');
        document = request.postDataJSON();
        revision++;
        return route.fulfill({ status: 201, headers: { ...headers, ETag: '"' + revision + '"' } });
      }
      if (!document) return route.fulfill({ status: 404, headers });
      return route.fulfill({ headers: { ...headers, ETag: '"' + revision + '"' }, json: document });
    });
    await device.goto(baseURL + 'settings/');
    await device.getByLabel('Layout').selectOption(layout);
    await device.getByLabel('Storage address').fill('tester@storage.example.org');
    await device.getByRole('button', { name: 'Connect storage' }).click();
  }
  await enter(page, 'advanced');
  await expect(page.getByText('Preferences are synced.')).toBeVisible();
  expect(document.layout).toBe('advanced');
  document.futureField = 'keep';
  const second = await browser.newPage();
  await enter(second, 'single');
  await expect(second.getByText(/The copies differ/)).toBeVisible();
  await second.getByRole('button', { name: 'Use settings from storage' }).click();
  await expect(second.getByLabel('Layout')).toHaveValue('advanced');
  await expect(second.getByText('Preferences are synced.')).toBeVisible();
  await second.getByLabel('Appearance').selectOption('light');
  await expect.poll(() => document.appearance).toBe('light');
  expect(document.futureField).toBe('keep');
  await page.getByLabel('Appearance').selectOption('dark');
  await expect(page.getByText(/The copies differ/)).toBeVisible();
  expect(document.appearance).toBe('light');
  await page.getByRole('button', { name: 'Use this device’s settings' }).click();
  await expect.poll(() => document.appearance).toBe('dark');
  await page.getByRole('button', { name: 'Disconnect storage' }).click();
  await expect(page.getByRole('button', { name: 'Connect storage' })).toBeVisible();
  expect(document.layout).toBe('advanced');
  await second.close();
});

test('the remoteStorage Dropbox backend uses PKCE and the same preferences document', async ({ page, baseURL }) => {
  await enable(page, { dropbox_app_key: 'test-app' });
  let document;
  const path = '/remotestorage/old-mastodon/preferences.json';
  const meta = { rev: '01', path_display: path, '.tag': 'file' };
  await page.route('https://*.dropboxapi.com/**', route => {
    const request = route.request();
    const endpoint = new URL(request.url()).pathname;
    const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Expose-Headers': 'Dropbox-API-Result' };
    switch (endpoint) {
      case '/oauth2/token': {
        const form = new URLSearchParams(request.postData());
        expect(form.get('code')).toBe('approved');
        expect(form.get('code_verifier')).toBeTruthy();
        expect(form.get('redirect_uri')).toBe(baseURL + 'settings/');
        return route.fulfill({ headers, json: { access_token: 'test-token', refresh_token: 'test-refresh', token_type: 'bearer', expires_in: 14400 } });
      }
      case '/2/users/get_current_account':
        return route.fulfill({ headers, json: { email: 'tester@example.org' } });
      case '/2/files/list_folder':
        return route.fulfill({ headers, json: { entries: document ? [meta] : [], cursor: 'test', has_more: false } });
      case '/2/files/get_metadata':
      case '/2/files/download':
        if (!document) return route.fulfill({ status: 409, headers, json: { error_summary: 'path/not_found/' } });
        if (endpoint.endsWith('metadata')) return route.fulfill({ headers, json: meta });
        return route.fulfill({ headers: { ...headers, 'Dropbox-API-Result': JSON.stringify(meta) }, contentType: 'application/octet-stream', body: JSON.stringify(document) });
      case '/2/files/upload':
        expect(JSON.parse(request.headers()['dropbox-api-arg']).path).toBe(path);
        document = request.postDataJSON();
        return route.fulfill({ headers, json: meta });
      default: throw new Error('Unexpected Dropbox request ' + endpoint);
    }
  });
  await page.route('https://www.dropbox.com/**', route => route.fulfill({ body: 'Authorization', contentType: 'text/plain' }));
  await page.goto('settings/?from=v4');
  await page.getByRole('button', { name: 'Connect Dropbox' }).click();
  await page.waitForURL('https://www.dropbox.com/**');
  const params = new URL(page.url()).searchParams;
  expect(params.get('client_id')).toBe('test-app');
  expect(params.get('code_challenge_method')).toBe('S256');
  expect(params.get('state')).toBeTruthy();
  expect(params.get('redirect_uri')).toBe(baseURL + 'settings/');
  const back = new URL(params.get('redirect_uri'));
  back.search = new URLSearchParams({ code: 'approved', state: params.get('state') }).toString();
  await page.goto(back.href);
  await expect(page.getByText('Preferences are synced.')).toBeVisible();
  expect(document).toMatchObject({ format, version: 1, layout: null });
  document.layout = 'advanced';
  await page.reload();
  await expect(page.getByLabel('Layout')).toHaveValue('advanced');
  await expect(page.getByText('Preferences are synced.')).toBeVisible();
  await enable(page); // This installation no longer offers Dropbox.
  const providerRequests = [];
  page.on('request', request => {
    if (new URL(request.url()).hostname.endsWith('dropboxapi.com')) providerRequests.push(request.url());
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Connect storage' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Connect Dropbox' })).toHaveCount(0);
  expect(providerRequests).toEqual([]);
});
