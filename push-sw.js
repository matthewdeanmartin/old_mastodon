// Old Mastodon's service worker: shows push notifications from the person's
// Mastodon server, and opens Old Mastodon when one is clicked. It does nothing
// else (no caching, no request handling). See apps/adapter-push/push.mjs.
const STORE = 'old-mastodon-push';
const TARGET = 'target';

async function readTarget() {
  try {
    const response = await (await caches.open(STORE)).match(TARGET);
    return response ? await response.json() : null;
  } catch { return null; }
}
const httpUrl = value => {
  try { return ['https:', 'http:'].includes(new URL(value).protocol) ? value : undefined; } catch { return undefined; }
};

// Which page to open on a click: the version (and notifications screen) that subscribed.
self.addEventListener('message', event => {
  const { type, url } = event.data || {};
  if (type !== 'old-mastodon:push-target' || !httpUrl(url) || new URL(url).origin !== self.location.origin) return;
  event.waitUntil(caches.open(STORE).then(cache => cache.put(TARGET, new Response(JSON.stringify({ url })))));
});

// Mastodon's payload: { title, body, icon, notification_id, notification_type, ... }.
// Shown as plain text (notifications never render HTML).
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { /* Not JSON: show a generic notification. */ }
  const text = value => (typeof value === 'string' ? value.slice(0, 500) : '');
  event.waitUntil(readTarget().then(target => self.registration.showNotification(text(data.title) || 'Mastodon', {
    body: text(data.body),
    icon: httpUrl(data.icon),
    tag: text(String(data.notification_id ?? '')) || undefined,
    data: { url: target?.url },
  })));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || new URL('./', self.registration.scope).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = windows.find(client => client.url.split('#')[0] === url.split('#')[0]);
    if (open) {
      await open.focus();
      return open.navigate ? open.navigate(url).catch(() => {}) : undefined;
    }
    return self.clients.openWindow(url);
  })());
});
