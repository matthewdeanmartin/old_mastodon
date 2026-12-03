// Contract smoke, group 1: each version's request client (our api.js in v1–v4,
// Mastodon's api.ts in v4.3+) makes real HTTP requests, with that version's own
// installed axios, against a tiny local server. Catches axios or Node changes
// that break sending the token, refusing other servers, paging, rate limits,
// error shapes, or the sanitizing and defaults applied to responses.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { VERSIONS, isWorkspace, installDom, loadVersion, startServer, sampleStatus } from './helpers/contract.mjs';

installDom();
let server;
const token = 'contract-token';
before(async () => {
  server = await startServer({
    'GET /api/v1/timelines/home': (request, url) => ({
      headers: { link: `<${server.origin}/api/v1/timelines/home?max_id=2000>; rel="next", <${server.origin}/api/v1/timelines/home?min_id=2001>; rel="prev"` },
      body: [sampleStatus('2001')],
    }),
    'GET /api/v1/notifications': () => ({ body: [] }),
    'GET /api/v1/accounts/verify_credentials': () => ({ status: 401, body: { error: 'The access token is invalid' } }),
    'GET /api/v1/limited': () => ({ status: 429, headers: { 'retry-after': '30' }, body: { error: 'Too many requests' } }),
  });
});
after(() => server.close());

const requestsTo = path => server.requests.filter(request => request.path === path);

// v1–v4: apps/<v>/api.js, which reads the tab's session for server and token.
async function classicClient(version) {
  sessionStorage.setItem(`old-mastodon:${version}:session`, JSON.stringify({ origin: server.origin, token, scope: 'read write follow' }));
  const module = await loadVersion(version, "export { default as api, getLinks } from './api';");
  // The interface passes its Redux store's getState; an empty state is enough.
  const getState = () => ({ getIn: (path, fallback) => fallback });
  return { client: module.api(getState), getLinks: module.getLinks };
}

// v4.3+: Mastodon's own api.ts, set up the way our main.jsx does (initial
// state carries the token; axios points at the server).
async function workspaceClient(version) {
  document.getElementById('initial-state')?.remove();
  const element = document.createElement('script');
  element.type = 'application/json';
  element.id = 'initial-state';
  element.textContent = JSON.stringify({ meta: { access_token: token, me: '1' }, accounts: {}, settings: {}, languages: [] });
  document.head.appendChild(element);
  const module = await loadVersion(version, "export { default as api, getLinks } from 'mastodon/api'; export { default as axios } from 'axios';");
  module.axios.defaults.baseURL = server.origin;
  return { client: module.api(), guest: module.api(false), getLinks: module.getLinks };
}

for (const version of VERSIONS) {
  test(`${version} requests carry the token and come back sanitized and paged`, async () => {
    const { client, getLinks } = isWorkspace(version) ? await workspaceClient(version) : await classicClient(version);
    const before = requestsTo('/api/v1/timelines/home').length;
    const response = await client.get('/api/v1/timelines/home');
    const sent = requestsTo('/api/v1/timelines/home').slice(before);
    assert.equal(sent.length, 1);
    assert.equal(sent[0].headers.authorization, `Bearer ${token}`);
    const [status] = response.data;
    assert.equal(status.id, '2001');
    assert.ok(!/onerror|<script/i.test(status.content), `content sanitized: ${status.content}`);
    assert.ok(!/<script/i.test(status.account.note), 'bio sanitized');
    assert.ok(!/javascript:/i.test(status.account.fields[0].value), 'profile field sanitized');
    const next = getLinks(response).refs.find(link => link.rel === 'next');
    assert.ok(next?.uri.includes('max_id=2000'), 'paging link parsed');
    if (isWorkspace(version)) {
      assert.deepEqual(status.tagged_collections, [], 'server defaults applied');
      // 4.5+ adds quotes to the boost count (4.3 predates quote posts).
      if (version !== 'v4.3') assert.equal(status.quotes_count, 0);
    }
  });

  test(`${version} errors keep the shape the interface reads`, async () => {
    const { client } = isWorkspace(version) ? await workspaceClient(version) : await classicClient(version);
    await assert.rejects(client.get('/api/v1/accounts/verify_credentials'), error => {
      assert.equal(error.response?.status, 401);
      assert.equal(error.response?.data?.error, 'The access token is invalid');
      return true;
    });
  });
}

for (const version of VERSIONS.filter(version => !isWorkspace(version))) {
  test(`${version} refuses other servers and asks for supported notification types`, async () => {
    const { client } = await classicClient(version);
    await assert.rejects(client.get('https://elsewhere.example/api/v1/timelines/home'));
    const before = requestsTo('/api/v1/notifications').length;
    await client.get('/api/v1/notifications');
    const [sent] = requestsTo('/api/v1/notifications').slice(before);
    assert.ok(sent.search.includes('supported_types'), 'supported_types[] added');
  });

  test(`${version} waits after a 429 instead of retrying straight away`, async () => {
    const { client } = await classicClient(version);
    await assert.rejects(client.get('/api/v1/limited'), error => error.response?.status === 429);
    const before = server.requests.length;
    await assert.rejects(client.get('/api/v1/timelines/home'), error => error.response?.status === 429);
    assert.equal(server.requests.length, before, 'no request sent while rate limited');
  });
}

for (const version of VERSIONS.filter(isWorkspace)) {
  test(`${version} signed-out requests send no token`, async () => {
    const { guest } = await workspaceClient(version);
    const before = requestsTo('/api/v1/timelines/home').length;
    await guest.get('/api/v1/timelines/home');
    const [sent] = requestsTo('/api/v1/timelines/home').slice(before);
    assert.equal(sent.headers.authorization, undefined);
  });
}
