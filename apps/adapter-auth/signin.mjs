// One sign-in for the whole site: every version uses the same sign-in to a
// server, instead of each version (and tab) signing in on its own.
//
// - The sign-in (server, token, scope) is kept in localStorage when "Stay signed
//   in on this browser" is on (the default), else in sessionStorage, where it is
//   still shared by every version open in that tab. Each version copies it into
//   its own tab session (old-mastodon:<v>:session), which the rest of its code
//   reads.
// - The app registered with each server is remembered and reused, so after the
//   first approval Mastodon skips its Authorize screen.
// - Every sign-in returns to one callback page (../signed-in/), which sends the
//   person back to the version they started from.
// - Signing out anywhere ends it for every version (and revokes the token).
import { hostedDefaults } from '../hosted/hosted.mjs';

const SIGNIN_KEY = 'old-mastodon:signin';
const STAY_KEY = 'old-mastodon:stay-signed-in';
const APPS_KEY = 'old-mastodon:apps';
export const PENDING_KEY = 'old-mastodon:oauth';

const local = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* Private browsing: this tab only. */ } },
  remove(key) { try { localStorage.removeItem(key); } catch { /* Nothing stored. */ } },
};
const parse = text => { try { return JSON.parse(text || 'null'); } catch { return null; } };

// The page every sign-in returns to (one address to register with a server).
export const callbackUrl = () => globalThis.oldMastodonDesktopCallback ?? new URL('../signed-in/', location.href).href;

// "Stay signed in on this browser": the person's choice, else the hosted copy's
// default (`shared_sign_in` in old-mastodon.json), else on.
export function staySignedIn() {
  const chosen = local.get(STAY_KEY);
  if (chosen === 'true' || chosen === 'false') return chosen === 'true';
  return hostedDefaults()?.shared_sign_in !== false;
}
export function setStaySignedIn(value) {
  local.set(STAY_KEY, value ? 'true' : 'false');
  const current = sharedSignIn();
  if (current) saveSharedSignIn(current);
}

export function sharedSignIn() {
  const value = parse(local.get(SIGNIN_KEY)) || parse(sessionStorage.getItem(SIGNIN_KEY));
  return value && typeof value.origin === 'string' && typeof value.token === 'string' && value.token
    ? { origin: value.origin, token: value.token, scope: typeof value.scope === 'string' ? value.scope : '' }
    : null;
}
export function saveSharedSignIn({ origin, token, scope }) {
  const value = JSON.stringify({ origin, token, scope });
  if (staySignedIn()) { local.set(SIGNIN_KEY, value); sessionStorage.removeItem(SIGNIN_KEY); }
  else { sessionStorage.setItem(SIGNIN_KEY, value); local.remove(SIGNIN_KEY); }
}
export function clearSharedSignIn() {
  local.remove(SIGNIN_KEY);
  sessionStorage.removeItem(SIGNIN_KEY);
  // Every version's copy in this tab.
  for (let i = sessionStorage.length - 1; i >= 0; i -= 1) {
    const key = sessionStorage.key(i);
    if (/^old-mastodon:[^:]+:session$/.test(key)) sessionStorage.removeItem(key);
  }
}

// The app registered with a server for this site, if it was registered for the
// current callback address.
export function rememberedApp(origin) {
  const app = parse(local.get(APPS_KEY))?.[origin];
  return app && app.redirect_uri === callbackUrl() && app.client_id && app.client_secret ? app : null;
}
export function rememberApp(origin, { client_id, client_secret }) {
  const apps = parse(local.get(APPS_KEY)) || {};
  apps[origin] = { client_id, client_secret, redirect_uri: callbackUrl() };
  local.set(APPS_KEY, JSON.stringify(apps));
}
export function forgetApp(origin) {
  const apps = parse(local.get(APPS_KEY)) || {};
  delete apps[origin];
  local.set(APPS_KEY, JSON.stringify(apps));
}
export const appCredentials = origin => parse(local.get(APPS_KEY))?.[origin] || null;
