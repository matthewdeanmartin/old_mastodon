// Hosted mode: for a Mastodon server's admin who hosts Old Mastodon for their
// own users (see docs/HOSTED_MODE.md). It is switched on by an
// configured `old-mastodon.json` file next to the version folders. Standard
// builds ship with hosted mode disabled.
//
// With it, every version:
// - signs in to that server with the admin's pre-registered OAuth app instead of
//   registering a new app per sign-in (if the admin marked it a "superapp",
//   Mastodon also skips its authorization screen);
// - starts that sign-in straight away (`auto_sign_in`, default on), except
//   right after the person signed out;
// - sets the default for "Stay signed in on this browser" (`shared_sign_in`;
//   see ../adapter-auth/signin.mjs, which shares one sign-in across versions).
const configPath = '../old-mastodon.json';
const signedOutKey = 'old-mastodon:hosted:signed-out';
let pending;
let resolved = null;
let storageOptions = null;
export const remoteStorageOptions = () => storageOptions;

// An https origin with nothing else (http only for local testing).
function serverOrigin(value) {
  try {
    const url = new URL(value.includes('://') ? value : `https://${value}`);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if ((url.protocol !== 'https:' && !local) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null;
    return url.origin;
  } catch { return null; }
}

async function load() {
  let response;
  try {
    response = await fetch(new URL(configPath, location.href), { cache: 'no-cache', redirect: 'error', signal: AbortSignal.timeout(5000) });
  } catch { return null; }
  if (!response.ok) return null;
  try {
    const data = await response.json();
    if (data?.remote_storage === true) {
      storageOptions = { dropboxAppKey: typeof data.dropbox_app_key === 'string' ? data.dropbox_app_key : '' };
    }
    // Standard builds disable hosted mode with {"hosted": false}.
    if (data?.hosted === false) return null;
    const server = serverOrigin(String(data?.server || ''));
    if (!server) throw new Error('"server" must be the https address of a Mastodon server');
    if (typeof data.client_id !== 'string' || !data.client_id) throw new Error('"client_id" is missing');
    return {
      server,
      client_id: data.client_id,
      client_secret: typeof data.client_secret === 'string' && data.client_secret ? data.client_secret : undefined,
      auto_sign_in: data.auto_sign_in !== false,
      shared_sign_in: data.shared_sign_in !== false,
    };
  } catch (error) {
    console.warn(`Old Mastodon: ignoring old-mastodon.json (${error.message})`);
    return null;
  }
}

// The hosted configuration, or null when this copy is not hosted.
export function hostedConfig() {
  pending ??= load().then(config => (resolved = config));
  return pending;
}

// The server to offer on the sign-in screen (after hostedConfig() has loaded).
export const defaultServer = fallback => (resolved ? new URL(resolved.server).host : fallback);

// The hosted copy's settings once loaded (null when not hosted), for defaults.
export const hostedDefaults = () => resolved;

export const hostedSession = {
  // Sign in straight away, unless this tab has just signed out.
  async shouldSignIn() {
    const config = await hostedConfig();
    return !!config?.auto_sign_in && !sessionStorage.getItem(signedOutKey);
  },
  signOut() { sessionStorage.setItem(signedOutKey, '1'); },
  signingIn() { sessionStorage.removeItem(signedOutKey); },
};
