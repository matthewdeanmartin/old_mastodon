// Gate 4 (spec/hosting_automated_test_ideas.md): hosted mode's config file
// (apps/hosted/hosted.mjs) must ignore anything malformed or unsafe, so a bad
// or tampered old-mastodon.json falls back to the ordinary sign-in instead of
// sending people somewhere else.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const moduleUrl = pathToFileURL(resolve('apps/hosted/hosted.mjs')).href;
let fresh = 0;
const memoryStorage = () => {
  const data = new Map();
  return {
    getItem: key => (data.has(key) ? data.get(key) : null), setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key),
    get length() { return data.size; }, key: index => [...data.keys()][index] ?? null,
  };
};

// Each test loads its own copy of the module (it caches the config) with a
// fake page: the given response for old-mastodon.json, and empty storage.
async function withConfig(body, { status = 200 } = {}) {
  globalThis.location = new URL('https://old.example.social/old_mastodon/v4.7/');
  globalThis.sessionStorage = memoryStorage();
  globalThis.localStorage = memoryStorage();
  globalThis.fetch = async url => {
    assert.equal(String(url), 'https://old.example.social/old_mastodon/old-mastodon.json');
    return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  };
  return import(`${moduleUrl}?test=${fresh++}`);
}

beforeEach(() => { console.warn = () => {}; });

test('a valid config is used, with the documented defaults', async () => {
  const { hostedConfig, defaultServer } = await withConfig({ server: 'https://example.social', client_id: 'abc' });
  assert.deepEqual(await hostedConfig(), { server: 'https://example.social', client_id: 'abc', client_secret: undefined, auto_sign_in: true, shared_sign_in: true });
  assert.equal(defaultServer('mastodon.social'), 'example.social');
});

test('the public copy file {"hosted": false} means no hosted mode, without a warning', async () => {
  let warned = false;
  console.warn = () => { warned = true; };
  const { hostedConfig } = await withConfig({ hosted: false });
  assert.equal(await hostedConfig(), null);
  assert.equal(warned, false);
});

test('no config file means no hosted mode', async () => {
  const { hostedConfig, defaultServer } = await withConfig('Not found', { status: 404 });
  assert.equal(await hostedConfig(), null);
  assert.equal(defaultServer('mastodon.social'), 'mastodon.social');
});

const rejected = {
  'malformed JSON': '{"server": ',
  'not an object': '"https://example.social"',
  'no server': { client_id: 'abc' },
  'http server': { server: 'http://example.social', client_id: 'abc' },
  'javascript: server': { server: 'javascript:alert(1)', client_id: 'abc' },
  'data: server': { server: 'data:text/html,hi', client_id: 'abc' },
  'server with a path': { server: 'https://example.social/evil', client_id: 'abc' },
  'server with credentials': { server: 'https://user:pass@example.social', client_id: 'abc' },
  'server with a query': { server: 'https://example.social/?x=1', client_id: 'abc' },
  'server with a fragment': { server: 'https://example.social/#x', client_id: 'abc' },
  'server as an object': { server: { toString: 'https://example.social' }, client_id: 'abc' },
  'no client_id': { server: 'https://example.social' },
  'empty client_id': { server: 'https://example.social', client_id: '' },
  'client_id not a string': { server: 'https://example.social', client_id: 123 },
};
for (const [name, body] of Object.entries(rejected)) {
  test(`config is ignored: ${name}`, async () => {
    const { hostedConfig } = await withConfig(body);
    assert.equal(await hostedConfig(), null);
  });
}

test('only literal false turns off staying signed in or auto sign-in', async () => {
  const { hostedConfig } = await withConfig({ server: 'https://example.social', client_id: 'abc', shared_sign_in: 'no', auto_sign_in: 0 });
  const config = await hostedConfig();
  assert.equal(config.shared_sign_in, true);
  assert.equal(config.auto_sign_in, true);
});

test('a non-string client_secret is dropped', async () => {
  const { hostedConfig } = await withConfig({ server: 'https://example.social', client_id: 'abc', client_secret: { evil: true } });
  assert.equal((await hostedConfig()).client_secret, undefined);
});

test('http is allowed only for local testing', async () => {
  for (const server of ['http://localhost:3000', 'http://127.0.0.1:3199']) {
    const { hostedConfig } = await withConfig({ server, client_id: 'abc' });
    assert.equal((await hostedConfig())?.server, server);
  }
});

// The site-wide sign-in (apps/adapter-auth/signin.mjs), which reads the hosted
// copy's default for "Stay signed in".
const signinUrl = pathToFileURL(resolve('apps/adapter-auth/signin.mjs')).href;
async function withSignin(config) {
  const hosted = await withConfig(config ?? 'Not found', { status: config ? 200 : 404 });
  await hosted.hostedConfig();
  // signin.mjs imports hosted.mjs: point it at this test's copy of the module.
  const source = (await import('node:fs')).readFileSync(new URL(signinUrl), 'utf8').replace("'../hosted/hosted.mjs'", JSON.stringify(`${moduleUrl}?test=${fresh - 1}`));
  const signin = await import(`data:text/javascript,${encodeURIComponent(source)}`);
  return { hosted, signin };
}

test('staying signed in is the default, unless a hosted copy turns it off or the person chooses', async () => {
  assert.equal((await withSignin()).signin.staySignedIn(), true);
  assert.equal((await withSignin({ server: 'https://example.social', client_id: 'abc', shared_sign_in: false })).signin.staySignedIn(), false);
  const { signin } = await withSignin({ server: 'https://example.social', client_id: 'abc', shared_sign_in: false });
  signin.setStaySignedIn(true);
  assert.equal(signin.staySignedIn(), true);
});

test('the sign-in is kept in localStorage when staying signed in, else for the tab only', async () => {
  const { signin } = await withSignin();
  signin.saveSharedSignIn({ origin: 'https://example.social', token: 't', scope: 'read write follow' });
  assert.ok(localStorage.getItem('old-mastodon:signin'));
  assert.equal(sessionStorage.getItem('old-mastodon:signin'), null);
  signin.setStaySignedIn(false);
  assert.equal(localStorage.getItem('old-mastodon:signin'), null, 'moved out of long-lived storage');
  assert.equal(signin.sharedSignIn().token, 't');
});

test('a malformed stored sign-in is ignored', async () => {
  const { signin } = await withSignin();
  localStorage.setItem('old-mastodon:signin', '{not json');
  assert.equal(signin.sharedSignIn(), null);
  localStorage.setItem('old-mastodon:signin', JSON.stringify({ origin: 'https://example.social', token: '' }));
  assert.equal(signin.sharedSignIn(), null);
});

test('signing out clears the stored sign-in and every version copy in the tab', async () => {
  const { signin } = await withSignin();
  signin.saveSharedSignIn({ origin: 'https://example.social', token: 't', scope: 'read' });
  sessionStorage.setItem('old-mastodon:v2:session', '{}');
  sessionStorage.setItem('old-mastodon:v4.7:session', '{}');
  sessionStorage.setItem('old-mastodon:v4.7:cache-scope', 'kept');
  signin.clearSharedSignIn();
  assert.equal(signin.sharedSignIn(), null);
  assert.equal(sessionStorage.getItem('old-mastodon:v2:session'), null);
  assert.equal(sessionStorage.getItem('old-mastodon:v4.7:session'), null);
  assert.equal(sessionStorage.getItem('old-mastodon:v4.7:cache-scope'), 'kept');
});

test('a remembered app is reused only for the callback address it was registered with', async () => {
  const { signin } = await withSignin();
  signin.rememberApp('https://example.social', { client_id: 'id', client_secret: 'secret' });
  assert.equal(signin.rememberedApp('https://example.social').client_id, 'id');
  assert.equal(signin.callbackUrl(), 'https://old.example.social/old_mastodon/signed-in/');
  const apps = JSON.parse(localStorage.getItem('old-mastodon:apps'));
  apps['https://example.social'].redirect_uri = 'https://elsewhere.example/signed-in/';
  localStorage.setItem('old-mastodon:apps', JSON.stringify(apps));
  assert.equal(signin.rememberedApp('https://example.social'), null);
  signin.forgetApp('https://example.social');
  assert.equal(signin.appCredentials('https://example.social'), null);
});

test('signing out stops hosted automatic sign-in for the tab until the next sign-in', async () => {
  const { hostedSession } = await withConfig({ server: 'https://example.social', client_id: 'abc' });
  assert.equal(await hostedSession.shouldSignIn(), true);
  hostedSession.signOut();
  assert.equal(await hostedSession.shouldSignIn(), false);
  hostedSession.signingIn();
  assert.equal(await hostedSession.shouldSignIn(), true);
});
