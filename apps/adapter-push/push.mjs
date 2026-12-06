// Push notifications for Old Mastodon v3–v5, through Mastodon's public push API
// (/api/v1/push/subscription). People opt in on the sign-in screen; the browser
// then shows notifications from their server even when no tab is open.
//
// - One service worker for the whole site (../push-sw.js, scope = the site),
//   which only shows notifications and opens the version that subscribed.
// - One subscription per browser: subscribing again replaces the browser's
//   subscription, so subscriptions left behind by earlier sign-ins point at a
//   dead address, and Mastodon drops them when the push service says so.
// - Signing out removes the subscription from the server and the browser.
const WANTED_KEY = 'old-mastodon:push:wanted';
const ALERTS = ['mention', 'status', 'reblog', 'follow', 'follow_request', 'favourite', 'poll', 'update', 'quote', 'quoted_update'];
const workerUrl = () => new URL('../push-sw.js', location.href);
const siteScope = () => new URL('../', location.href);

export const pushSupported = () => typeof window !== 'undefined' && window.isSecureContext !== false
  && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// The extra OAuth scope a sign-in asks for when the person wants notifications.
export const pushScope = wanted => (wanted ? ' push' : '');

// Called from the sign-in click (browsers only ask for permission during a
// click). Returns true if notifications may be shown; remembers the choice for
// after the server's sign-in.
export async function askForPush() {
  if (!pushSupported()) return false;
  // Ask unless already granted: a browser where the site is blocked answers
  // "denied" straight away, without showing anything.
  let permission = Notification.permission;
  if (permission !== 'granted') permission = await Notification.requestPermission();
  const granted = permission === 'granted';
  if (granted) sessionStorage.setItem(WANTED_KEY, '1');
  else sessionStorage.removeItem(WANTED_KEY);
  return granted;
}

const base64ToBytes = value => {
  const text = atob(value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '='));
  return Uint8Array.from(text, character => character.charCodeAt(0));
};

// The form body Mastodon's POST /api/v1/push/subscription takes.
export function subscriptionBody(subscription) {
  const json = subscription.toJSON();
  const body = new URLSearchParams({
    'subscription[endpoint]': json.endpoint,
    'subscription[keys][p256dh]': json.keys.p256dh,
    'subscription[keys][auth]': json.keys.auth,
    'data[policy]': 'all',
  });
  for (const alert of ALERTS) body.append(`data[alerts][${alert}]`, 'true');
  return body;
}

async function serverKey(origin) {
  for (const path of ['/api/v2/instance', '/api/v1/instance']) {
    try {
      const response = await fetch(origin + path, { signal: AbortSignal.timeout(10000) });
      if (!response.ok) continue;
      const instance = await response.json();
      const key = instance?.configuration?.vapid?.public_key;
      if (typeof key === 'string' && key) return key;
    } catch { /* Try the next one. */ }
  }
  return null;
}

// After signing in: subscribe if the person asked for notifications on the
// sign-in screen and the token allows push. Never throws (notifications are an
// extra; sign-in must not fail because of them).
export async function enablePush({ origin, token, scope = '', openUrl }) {
  try {
    if (!sessionStorage.getItem(WANTED_KEY)) return false;
    sessionStorage.removeItem(WANTED_KEY);
    // Permission was granted during the sign-in click (that's when WANTED_KEY is
    // set); if it has gone since, subscribe() below refuses and nothing happens.
    if (!pushSupported() || !scope.split(' ').includes('push')) return false;
    const key = await serverKey(origin);
    if (!key) return false;
    const registration = await navigator.serviceWorker.register(workerUrl(), { scope: siteScope().pathname });
    await navigator.serviceWorker.ready;
    // Replace any earlier subscription (see the top of this file).
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(key) });
    const response = await fetch(`${origin}/api/v1/push/subscription`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: subscriptionBody(subscription), signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) { await subscription.unsubscribe(); return false; }
    (registration.active || navigator.serviceWorker.controller)?.postMessage({ type: 'old-mastodon:push-target', url: openUrl, origin });
    localStorage.setItem('old-mastodon:push:origin', origin);
    return true;
  } catch (error) {
    console.warn('Old Mastodon: notifications could not be turned on', error);
    return false;
  }
}

// On sign-out: remove the server's subscription for this sign-in, and the
// browser's if it belongs to this server. Uses keepalive, as the page is leaving.
export function disablePush({ origin, token } = {}) {
  try {
    if (!origin || !token || !pushSupported()) return;
    fetch(`${origin}/api/v1/push/subscription`, { method: 'DELETE', headers: { Authorization: `Bearer ${token}` }, keepalive: true }).catch(() => {});
    if (localStorage.getItem('old-mastodon:push:origin') !== origin) return;
    localStorage.removeItem('old-mastodon:push:origin');
    navigator.serviceWorker.getRegistration(siteScope().pathname)
      .then(registration => registration?.pushManager.getSubscription())
      .then(subscription => subscription?.unsubscribe())
      .catch(() => {});
  } catch { /* Signing out must not fail. */ }
}
