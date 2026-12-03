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
  return { getItem: key => (data.has(key) ? data.get(key) : null), setItem: (key, value) => data.set(key, String(value)), removeItem: key => data.delete(key) };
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
  assert.deepEqual(await hostedConfig(), { server: 'https://example.social', client_id: 'abc', client_secret: undefined, auto_sign_in: true, shared_sign_in: false });
  assert.equal(defaultServer('mastodon.social'), 'example.social');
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

test('only literal true turns on shared sign-in; only literal false turns off auto sign-in', async () => {
  const { hostedConfig } = await withConfig({ server: 'https://example.social', client_id: 'abc', shared_sign_in: 'yes', auto_sign_in: 0 });
  const config = await hostedConfig();
  assert.equal(config.shared_sign_in, false);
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

test('a shared sign-in is used only for the configured server, and only when switched on', async () => {
  const on = await withConfig({ server: 'https://example.social', client_id: 'abc', shared_sign_in: true });
  localStorage.setItem('old-mastodon:hosted:session', JSON.stringify({ origin: 'https://evil.example', token: 't', scope: 'read write follow' }));
  assert.equal(await on.hostedSession.load(), null);
  localStorage.setItem('old-mastodon:hosted:session', JSON.stringify({ origin: 'https://example.social', token: '', scope: 'read' }));
  assert.equal(await on.hostedSession.load(), null);
  localStorage.setItem('old-mastodon:hosted:session', '{not json');
  assert.equal(await on.hostedSession.load(), null);
  localStorage.setItem('old-mastodon:hosted:session', JSON.stringify({ origin: 'https://example.social', token: 't', scope: 'read write follow' }));
  assert.equal((await on.hostedSession.load())?.token, 't');

  const off = await withConfig({ server: 'https://example.social', client_id: 'abc' });
  localStorage.setItem('old-mastodon:hosted:session', JSON.stringify({ origin: 'https://example.social', token: 't', scope: 'read write follow' }));
  assert.equal(await off.hostedSession.load(), null);
  await off.hostedSession.save({ origin: 'https://example.social', token: 'new', scope: 'read write follow' });
  assert.equal(JSON.parse(localStorage.getItem('old-mastodon:hosted:session')).token, 't', 'not saved when sharing is off');
});

test('a sign-in for another server is never saved as the shared one', async () => {
  const { hostedSession } = await withConfig({ server: 'https://example.social', client_id: 'abc', shared_sign_in: true });
  await hostedSession.save({ origin: 'https://elsewhere.example', token: 'other', scope: 'read write follow' });
  assert.equal(localStorage.getItem('old-mastodon:hosted:session'), null);
});

test('signing out stops automatic sign-in for the tab until the next sign-in', async () => {
  const { hostedSession } = await withConfig({ server: 'https://example.social', client_id: 'abc', shared_sign_in: true });
  localStorage.setItem('old-mastodon:hosted:session', JSON.stringify({ origin: 'https://example.social', token: 't', scope: 'read write follow' }));
  assert.equal(await hostedSession.shouldSignIn(), true);
  hostedSession.signOut();
  assert.equal(localStorage.getItem('old-mastodon:hosted:session'), null);
  assert.equal(await hostedSession.shouldSignIn(), false);
  hostedSession.signingIn();
  assert.equal(await hostedSession.shouldSignIn(), true);
});
