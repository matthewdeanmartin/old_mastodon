const pendingKey = 'old-mastodon:v1:oauth';
const sessionKey = 'old-mastodon:v1:session';
export function instanceOrigin(value) {
  const url = new URL(value.includes('://') ? value : `https://${value}`);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw new Error('Enter an HTTPS instance hostname.');
  return url.origin;
}
export async function json(origin, path, options = {}) {
  const response = await fetch(origin + path, { ...options, signal:AbortSignal.timeout(20000), redirect: 'error' });
  if (!response.ok) throw new Error(`Instance request failed (${response.status}). Please try signing in again.`);
  return response.json();
}
const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), n => n.toString(16).padStart(2, '0')).join('');
export async function signIn(value) {
  const origin = instanceOrigin(value);
  const redirect_uri = location.origin + location.pathname;
  const verifier = random(), state = random();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const app = await json(origin, '/api/v1/apps', { method:'POST', body:new URLSearchParams({ client_name:'Old Mastodon v1', redirect_uris:redirect_uri, scopes:'read write follow' }) });
  if (!app.client_id || !app.client_secret) throw new Error('The instance did not return valid app credentials.');
  sessionStorage.setItem(pendingKey, JSON.stringify({ origin, redirect_uri, verifier, state, client_id:app.client_id, client_secret:app.client_secret, created:Date.now() }));
  location.assign(`${origin}/oauth/authorize?${new URLSearchParams({ client_id:app.client_id, redirect_uri, response_type:'code', scope:'read write follow', state, code_challenge:challenge, code_challenge_method:'S256' })}`);
}
export async function restore() {
  const query = new URLSearchParams(location.search);
  if (query.has('code') || query.has('error')) {
    const saved = sessionStorage.getItem(pendingKey);
    sessionStorage.removeItem(pendingKey);
    history.replaceState(null, '', location.pathname);
    if (!saved) throw new Error('No pending sign-in. Please start again.');
    const pending = JSON.parse(saved);
    if (query.get('state') !== pending.state || Date.now() - pending.created > 600000) throw new Error('Sign-in verification failed. Please start again.');
    if (query.has('error')) throw new Error('Sign-in was declined.');
    const token = await json(pending.origin, '/oauth/token', { method:'POST', body:new URLSearchParams({ grant_type:'authorization_code', code:query.get('code'), client_id:pending.client_id, client_secret:pending.client_secret, redirect_uri:pending.redirect_uri, code_verifier:pending.verifier }) });
    if (typeof token.access_token !== 'string' || !token.access_token) throw new Error('The instance did not return an access token.');
    sessionStorage.setItem(sessionKey, JSON.stringify({ origin:pending.origin, token:token.access_token, scope:token.scope }));
  }
  const session = JSON.parse(sessionStorage.getItem(sessionKey) || 'null');
  if (session && !['read','write','follow'].every(scope => (session.scope || '').split(' ').includes(scope))) {
    sessionStorage.removeItem(sessionKey);
    throw new Error('Sign in again to authorize the original composer and account controls.');
  }
  return session;
}
export function logout() { sessionStorage.removeItem(sessionKey); sessionStorage.removeItem(pendingKey); location.assign(location.pathname); }
