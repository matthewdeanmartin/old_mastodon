// Push notifications: the subscription Mastodon is sent, and the service worker
// (site/push-sw.js) run with stand-ins for the browser's service-worker objects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { pushScope, subscriptionBody } from '../../apps/adapter-push/push.mjs';

test('the push scope is only asked for when wanted', () => {
  assert.equal(`read write follow${pushScope(true)}`, 'read write follow push');
  assert.equal(`read write follow${pushScope(false)}`, 'read write follow');
});

test('the subscription is sent in the form Mastodon takes, for every notification type', () => {
  const body = subscriptionBody({ toJSON: () => ({ endpoint: 'https://push.example/x', keys: { p256dh: 'P', auth: 'A' } }) });
  assert.equal(body.get('subscription[endpoint]'), 'https://push.example/x');
  assert.equal(body.get('subscription[keys][p256dh]'), 'P');
  assert.equal(body.get('subscription[keys][auth]'), 'A');
  assert.equal(body.get('data[policy]'), 'all');
  for (const alert of ['mention', 'follow', 'reblog', 'favourite', 'poll', 'status', 'update', 'follow_request']) assert.equal(body.get(`data[alerts][${alert}]`), 'true', alert);
});

// Runs site/push-sw.js with a fake service-worker environment.
function serviceWorker({ windows = [] } = {}) {
  const listeners = {};
  const store = new Map();
  const shown = [];
  const opened = [];
  const context = {
    URL, Response, JSON, String, Promise,
    caches: { open: async () => ({ put: async (key, response) => store.set(key, await response.text()), match: async key => (store.has(key) ? new Response(store.get(key)) : undefined) }) },
    clients: { matchAll: async () => windows, openWindow: async url => { opened.push(url); } },
  };
  context.self = {
    location: new URL('https://old.example.social/old_mastodon/push-sw.js'),
    registration: { scope: 'https://old.example.social/old_mastodon/', showNotification: async (title, options) => { shown.push({ title, ...options }); } },
    clients: context.clients,
    addEventListener: (type, listener) => { listeners[type] = listener; },
  };
  vm.runInNewContext(readFileSync('site/push-sw.js', 'utf8'), context);
  const dispatch = async (type, event) => {
    const pending = [];
    listeners[type]({ ...event, waitUntil: promise => pending.push(promise) });
    await Promise.all(pending);
  };
  return { dispatch, shown, opened };
}

test('a push is shown as plain text, with only an http(s) icon, and opens the version that subscribed', async () => {
  const worker = serviceWorker();
  await worker.dispatch('message', { data: { type: 'old-mastodon:push-target', url: 'https://old.example.social/old_mastodon/v4.7/#/notifications' } });
  const payload = { title: '<b>Alice</b> mentioned you', body: '<img src=x onerror=alert(1)>Hello', icon: 'javascript:alert(1)', notification_id: 42 };
  await worker.dispatch('push', { data: { json: () => payload } });
  assert.equal(worker.shown.length, 1);
  assert.equal(worker.shown[0].title, '<b>Alice</b> mentioned you', 'text, never HTML (the Notification API renders text)');
  assert.equal(worker.shown[0].icon, undefined, 'script URL icon dropped');
  assert.equal(worker.shown[0].tag, '42');
  assert.equal(worker.shown[0].data.url, 'https://old.example.social/old_mastodon/v4.7/#/notifications');
  await worker.dispatch('notificationclick', { notification: { data: worker.shown[0].data, close: () => {} } });
  assert.deepEqual(worker.opened, ['https://old.example.social/old_mastodon/v4.7/#/notifications']);
});

test('a malformed push still shows a notification; a click target from another site is ignored', async () => {
  const worker = serviceWorker();
  await worker.dispatch('message', { data: { type: 'old-mastodon:push-target', url: 'https://evil.example/' } });
  await worker.dispatch('push', { data: { json: () => { throw new Error('not JSON'); } } });
  assert.equal(worker.shown[0].title, 'Mastodon');
  assert.equal(worker.shown[0].data.url, undefined);
  await worker.dispatch('notificationclick', { notification: { data: worker.shown[0].data, close: () => {} } });
  assert.deepEqual(worker.opened, ['https://old.example.social/old_mastodon/'], 'falls back to the site, never another site');
});

test('a click focuses an already open tab of that version instead of opening another', async () => {
  let focused = false;
  const tab = { url: 'https://old.example.social/old_mastodon/v2/#/home', focus: async () => { focused = true; }, navigate: async () => {} };
  const worker = serviceWorker({ windows: [tab] });
  await worker.dispatch('notificationclick', { notification: { data: { url: 'https://old.example.social/old_mastodon/v2/#/notifications' }, close: () => {} } });
  assert.equal(focused, true);
  assert.deepEqual(worker.opened, []);
});
