import RemoteStorage from 'remotestoragejs';
import { collectPreferences, MAX_FILE_BYTES, mergePreferences, readPreferences } from './preferences.mjs';

const folder = 'old-mastodon';
const path = '/' + folder + '/preferences.json';
const pendingKey = 'old-mastodon:remote-storage-oauth';

class PreferenceStorage extends RemoteStorage {
  authorize(options) {
    const state = options.state || crypto.randomUUID();
    sessionStorage.setItem(pendingKey, state);
    super.authorize({ ...options, state });
  }
}

// rs.js also supports URL-driven discovery. Only pass it OAuth results for
// a connection initiated in this tab. Keep the return URL on the settings page.
function consumeCallback() {
  const url = new URL(location.href);
  const params = new URLSearchParams(url.search);
  for (const [key, value] of new URLSearchParams(url.hash.slice(1))) params.append(key, value);
  const clean = new URL(location.pathname, location.origin);
  if (url.searchParams.has('from')) clean.searchParams.set('from', url.searchParams.get('from'));
  const returned = ['access_token', 'code', 'error'].some(key => params.has(key));
  let accepted = false;
  if (returned) {
    const state = sessionStorage.getItem(pendingKey);
    accepted = !!state && params.getAll('state').length === 1 && params.get('state') === state;
    if (accepted) {
      sessionStorage.removeItem(pendingKey);
      if (params.has('error')) accepted = false;
    }
    if (accepted) {
      // The state was checked here. rs.js consumes the remaining response.
      const fields = new URLSearchParams();
      for (const key of ['access_token', 'code', 'scope', 'token_type']) {
        if (params.has(key)) fields.set(key, params.get(key));
      }
      clean.hash = fields.toString();
    }
  }
  if (clean.href !== url.href) history.replaceState(history.state, '', clean);
  return !returned || accepted;
}

export function remotePreferences({ languages, dropboxAppKey, status, connected, disconnected, restore }) {
  const validCallback = consumeCallback();
  const disableFeatures = dropboxAppKey ? ['GoogleDrive'] : ['GoogleDrive', 'Dropbox'];
  const rs = new PreferenceStorage({ cache: false, disableFeatures });
  if ((!dropboxAppKey && rs.backend === 'dropbox') || rs.backend === 'googledrive') {
    rs.setBackend('remotestorage');
  }
  rs.access.claim(folder, 'rw');
  if (dropboxAppKey) rs.setApiKeys({ dropbox: dropboxAppKey });
  let busy = false;
  let queued;
  let account;

  // Record the last settings actually shared by this storage account and
  // device. A first connection with existing data always offers a choice.
  async function sync(direction = 'auto') {
    if (!account) return;
    if (busy) {
      if (!queued || direction !== 'auto') queued = direction;
      return;
    }
    busy = true;
    const user = account;
    const key = 'old-mastodon:remote-storage-base:' + user;
    try {
      const result = await rs.remote.get(path);
      if (account !== user) return;
      if (result.statusCode !== 200 && result.statusCode !== 404) throw new Error();
      const current = collectPreferences();
      const local = JSON.stringify(current);
      const base = localStorage.getItem(key);
      const exists = result.statusCode === 200;
      let document;
      let remote = null;
      if (exists) {
        let body = result.body;
        if (body instanceof ArrayBuffer) body = new TextDecoder('utf-8', { fatal: true }).decode(body);
        const raw = typeof body === 'string' ? body : JSON.stringify(body);
        if (new Blob([raw]).size > MAX_FILE_BYTES) throw new Error();
        document = JSON.parse(raw);
        const patch = readPreferences(document, languages);
        remote = JSON.stringify(mergePreferences(base ? JSON.parse(base) : current, patch));
      }
      if (remote === local) {
        localStorage.setItem(key, local);
      } else if (direction === 'restore' || (direction === 'auto' && exists && local === base)) {
        if (!exists) { status('empty'); return; }
        restore(document);
        localStorage.setItem(key, JSON.stringify(collectPreferences()));
        location.reload();
        return;
      } else if (direction === 'save' || (direction === 'auto' && remote === base)) {
        if (rs.remote.supportsRevs === false || (exists && !result.revision)) throw new Error();
        const payload = JSON.stringify(mergePreferences(document ?? {}, current));
        if (new Blob([payload]).size > MAX_FILE_BYTES) throw new Error();
        const saved = await rs.remote.put(path, payload, 'application/json', exists ? { ifMatch: result.revision } : { ifNoneMatch: '*' });
        if (saved.statusCode === 412) { status('conflict'); return; }
        if (![200, 201, 204].includes(saved.statusCode)) throw new Error();
        if (account !== user) return;
        localStorage.setItem(key, local);
      } else {
        status('conflict'); return;
      }
      status('synced');
    } catch {
      if (account === user) status('remote_error');
    } finally {
      busy = false;
      const next = queued;
      queued = undefined;
      if (next) void sync(next);
    }
  }
  rs.on('connected', () => {
    account = rs.backend + ':' + rs.remote.userAddress;
    connected(rs.remote.userAddress);
    void sync();
  });
  rs.on('error', () => status('remote_error'));
  rs.on('disconnected', () => { account = null; disconnected(); });
  if (!validCallback) status('remote_error');
  return {
    connect: address => rs.connect(address),
    connectDropbox: () => rs.dropbox.connect().catch(() => status('remote_error')),
    disconnect() {
      if (account) localStorage.removeItem('old-mastodon:remote-storage-base:' + account);
      account = null;
      rs.disconnect();
    },
    sync,
  };
}
