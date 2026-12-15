import { verifyAccount } from '../adapter-auth/verify-account.mjs';
import { t } from '../adapter-i18n/intl.mjs';
import { hostedConfig, hostedDefaults, hostedSession } from '../hosted/hosted.mjs';
import { sanitizeServerData } from '../adapter-safety/server-data.mjs';
import { disablePush, pushScope } from '../adapter-push/push.mjs';
import { PENDING_KEY, appCredentials, broadcastSignOut, callbackUrl, clearSharedSignIn, forgetApp, rememberApp, rememberedApp, saveSharedSignIn, sharedSignIn } from '../adapter-auth/signin.mjs';
// This version's copy of the site-wide sign-in (../adapter-auth/signin.mjs).
const sessionKey = 'old-mastodon:v4.7:session';
export function instanceOrigin(value) {
  let url;
  try { url = new URL(value.includes('://') ? value : `https://${value}`); } catch { throw new Error(t('old_mastodon.session.https_required')); }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw new Error(t('old_mastodon.session.https_required'));
  return url.origin;
}
export async function json(origin, path, options = {}) {
  const response = await fetch(origin + path, { ...options, signal:AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw Object.assign(new Error(t('old_mastodon.session.request_failed',{status:response.status})), { status: response.status });
  // Server data is untrusted (see ../adapter-safety/server-data.mjs).
  return sanitizeServerData(await response.json());
}
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
// `push`: also ask for permission to send push notifications (sign-in screen checkbox).
export async function signIn(value, { push = false } = {}) {
  const origin = instanceOrigin(value);
  // Every version signs in through one callback page, which returns here.
  const redirect_uri = callbackUrl();
  const verifier = random(), state = random();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  // Hosted mode uses the admin's pre-registered app; otherwise the app this site
  // registered with the server before, or a new one (remembered for next time).
  const hosted = await hostedConfig();
  const preset = hosted?.server === origin;
  let app = preset ? { client_id:hosted.client_id, client_secret:hosted.client_secret } : rememberedApp(origin);
  if (!app) {
    app = await json(origin, '/api/v1/apps', { method:'POST', body:new URLSearchParams({ client_name:'Old Mastodon', redirect_uris:redirect_uri, scopes:'read write follow push', website:new URL('../', location.href).href }) });
    if (app.client_id && app.client_secret) rememberApp(origin, app);
  }
  if (!app.client_id || (!preset && !app.client_secret)) throw new Error(t('old_mastodon.session.invalid_app'));
  hostedSession.signingIn();
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ origin, redirect_uri, verifier, state, client_id:app.client_id, client_secret:app.client_secret, preset, returnTo:location.origin + location.pathname, returnHash:location.hash, created:Date.now() }));
  location.assign(`${origin}/oauth/authorize?${new URLSearchParams({ client_id:app.client_id, redirect_uri, response_type:'code', scope:`read write follow${pushScope(push)}`, state, code_challenge:challenge, code_challenge_method:'S256' })}`);
}
// Looking around without signing in (Mastodon 4.0+ has a signed-out mode): a
// session with the server's address and no token.
export function startGuest(value) {
  sessionStorage.setItem(sessionKey, JSON.stringify({ origin:instanceOrigin(value), token:null, guest:true, accountId:'guest' }));
}
export async function restore() {
  await hostedConfig();
  const query = new URLSearchParams(location.search);
  // ?server=example.social opens that server signed out; ?sign_in shows the
  // sign-in screen (to sign in to another server, or leave guest mode).
  if (query.has('server') || query.has('sign_in')) {
    history.replaceState(null, '', location.pathname + location.hash);
    if (query.has('sign_in')) { sessionStorage.removeItem(sessionKey); return null; }
    startGuest(query.get('server') || 'mastodon.social');
  }
  if (query.has('code') || query.has('error')) {
    const saved = sessionStorage.getItem(PENDING_KEY);
    sessionStorage.removeItem(PENDING_KEY);
    history.replaceState(null, '', location.pathname);
    if (!saved) throw new Error(t('old_mastodon.session.no_pending'));
    const pending = JSON.parse(saved);
    if (query.get('state') !== pending.state || Date.now() - pending.created > 600000) throw new Error(t('old_mastodon.session.verification_failed'));
    if (query.has('error')) throw new Error(t('old_mastodon.session.declined'));
    let token;
    try {
      token = await json(pending.origin, '/oauth/token', { method:'POST', body:new URLSearchParams({ grant_type:'authorization_code', code:query.get('code'), client_id:pending.client_id, ...(pending.client_secret ? { client_secret:pending.client_secret } : {}), redirect_uri:pending.redirect_uri, code_verifier:pending.verifier }) });
    } catch (error) {
      // A remembered app the server no longer knows: register afresh next time.
      if (!pending.preset) forgetApp(pending.origin);
      throw error;
    }
    if (typeof token.access_token !== 'string' || !token.access_token) throw new Error(t('old_mastodon.session.no_token'));
    const signedIn = { origin:pending.origin, token:token.access_token, scope:token.scope };
    sessionStorage.setItem(sessionKey, JSON.stringify(signedIn));
    saveSharedSignIn(signedIn);
    if (pending.returnHash?.startsWith('#/')) history.replaceState(null, '', location.pathname + pending.returnHash);
  }
  if (!sessionStorage.getItem(sessionKey)) {
    // Signed in already (another version, or another tab): check it still works.
    const shared = sharedSignIn();
    if (shared) {
      try {
        await verifyAccount(json, shared);
        if (sharedSignIn()?.token === shared.token) sessionStorage.setItem(sessionKey, JSON.stringify(shared));
      } catch (error) {
        if (error.retryVerification) throw error;
        if (sharedSignIn()?.token === shared.token) clearSharedSignIn();
      }
    }
  }
  const session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
  if (session?.guest) {
    // A tab opened with noopener needs the public server to resolve local post IDs.
    const url = new URL(location.href);
    url.searchParams.set('server', session.origin);
    history.replaceState(history.state, '', url);
    return session;
  }
  if (session && !['read','write','follow'].every(scope => (session.scope || '').split(' ').includes(scope))) {
    sessionStorage.removeItem(sessionKey);
    throw new Error(t('old_mastodon.session.reauthorize'));
  }
  // Hosted mode goes straight to the server's sign-in (not right after signing out).
  if (!session && await hostedSession.shouldSignIn()) {
    await signIn((await hostedConfig()).server);
    return new Promise(() => {}); // The page is leaving for the server.
  }
  return session;
}
// Signing out ends this account's sign-in for every version and tab: the token
// is revoked on the server, and its stored sign-in and every copy are removed.
export function logout() {
  hostedSession.signOut();
  const session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null') || sharedSignIn() || {};
  disablePush(session);
  if (session.origin && session.token) {
    const hosted = hostedDefaults();
    const app = hosted?.server === session.origin ? hosted : appCredentials(session.origin);
    if (app?.client_id) {
      fetch(`${session.origin}/oauth/revoke`, { method:'POST', keepalive:true, body:new URLSearchParams({ token:session.token, client_id:app.client_id, ...(app.client_secret ? { client_secret:app.client_secret } : {}) }) }).catch(() => {});
    }
  }
  clearSharedSignIn(session);
  broadcastSignOut(session);
  sessionStorage.removeItem(PENDING_KEY);
  // The sign-out dialog steps back in history as it closes, which would cancel
  // an immediate page change; go to the sign-in screen once that has happened.
  setTimeout(() => location.replace(location.pathname), 100);
}
