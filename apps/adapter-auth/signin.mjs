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
// - Signing out ends that account's sign-in in every version and tab (and
//   revokes the token); other accounts signed in in other tabs stay signed in.
import { hostedDefaults, hostedSession } from '../hosted/hosted.mjs';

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
// Signing out tells the other tabs which account signed out: its server and
// account ID (not secret; no token). Each tab clears only its sessions for that
// account, so another account signed in elsewhere stays signed in. A short list
// of recent sign-outs reaches tabs that were suspended or on another page.
const LOGOUT_KEY = 'old-mastodon:sign-outs';
const SEEN_KEY = 'old-mastodon:sign-outs-seen';
const signOuts = () => { const list = parse(local.get(LOGOUT_KEY)); return Array.isArray(list) ? list : []; };
const latestSignOut = () => signOuts().at(-1)?.id ?? null;

// `session`: the signing-out version's session ({ origin, token, accountId }).
export function broadcastSignOut(session) {
  if (!session?.origin || !session.accountId || session.guest) return;
  const id = crypto.randomUUID();
  local.set(LOGOUT_KEY, JSON.stringify([...signOuts(), { id, origin: session.origin, accountId: String(session.accountId) }].slice(-20)));
  sessionStorage.setItem(SEEN_KEY, id);
}

// The tab's sign-ins (each version's copy, and the shared tab copy) that belong
// to an account that signed out elsewhere.
function applyRemoteSignOut() {
  const list = signOuts();
  const seen = sessionStorage.getItem(SEEN_KEY);
  if (!list.length || list.at(-1).id === seen) return false;
  sessionStorage.setItem(SEEN_KEY, list.at(-1).id);
  const at = list.findIndex(item => item.id === seen);
  const accounts = list.slice(at + 1).map(item => item.origin + ' ' + item.accountId);
  const sessionKeys = Object.keys(sessionStorage).filter(key => /^old-mastodon:[^:]+:session$/.test(key));
  const tokens = new Set();
  for (const key of sessionKeys) {
    const session = parse(sessionStorage.getItem(key));
    if (session?.token && accounts.includes(session.origin + ' ' + session.accountId)) tokens.add(session.token);
  }
  if (!tokens.size) return false;
  for (const key of sessionKeys) if (tokens.has(parse(sessionStorage.getItem(key))?.token)) sessionStorage.removeItem(key);
  if (tokens.has(parse(sessionStorage.getItem(SIGNIN_KEY))?.token)) sessionStorage.removeItem(SIGNIN_KEY);
  if (tokens.has(parse(local.get(SIGNIN_KEY))?.token)) local.remove(SIGNIN_KEY);
  hostedSession.signOut();
  return true;
}

if (typeof window !== 'undefined' && window.addEventListener) {
  // A new tab has no sign-in from before the sign-outs already listed.
  if (sessionStorage.getItem(SEEN_KEY) === null) sessionStorage.setItem(SEEN_KEY, latestSignOut() ?? '');
  applyRemoteSignOut();
  const refresh = () => { if (applyRemoteSignOut()) location.reload(); };
  window.addEventListener('storage', event => { if (event.key === LOGOUT_KEY) refresh(); });
  const signOutAtLoad = latestSignOut();
  window.addEventListener('pageshow', event => {
    // Another document in this same tab may already have cleared storage
    // while the browser kept this signed-in page in its back/forward cache.
    if (event.persisted && latestSignOut() !== signOutAtLoad) location.reload();
    else refresh();
  });
}

// `signedOut`: the session signing out. The browser-wide sign-in is kept when it
// belongs to another sign-in (another account signed in since, in another tab).
export function clearSharedSignIn(signedOut) {
  if (!signedOut?.token || parse(local.get(SIGNIN_KEY))?.token === signedOut.token) local.remove(SIGNIN_KEY);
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
