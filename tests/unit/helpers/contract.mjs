// Helpers for the contract smoke tests (tests/unit/contract-*.test.mjs). These
// check that the code we ship still works with whatever React, axios, DOMPurify
// and Node it runs on, without a browser:
//
// - loadVersion() compiles a version's real modules with that version's own
//   build settings (the same esbuild plugins, or the aliases of its Vite config)
//   and imports the result, so tests run the shipped code against that version's
//   installed packages.
// - installDom() provides a DOM (jsdom, which DOMPurify supports; happy-dom's
//   DOM let DOMPurify pass unsafe markup) for code that needs one,
//   while keeping Node's own fetch, so requests really go over the network.
// - startServer() is a tiny in-process HTTP server with canned responses.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSDOM } from 'jsdom';
import { v1Compat } from '../../../scripts/v1-compat.mjs';
import { modernCompat } from '../../../scripts/modern-compat.mjs';
import { v43Compat } from '../../../scripts/build-v43.mjs';

export const root = resolve(import.meta.dirname, '../../..');
const cache = join(root, 'node_modules/.cache/old-mastodon-contract');
export const VERSIONS = ['v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];
export const isWorkspace = version => ['v4.3', 'v4.7', 'v5'].includes(version);

// The aliases of apps/<v>/vite.config.mts (v4.7 and v5).
function viteAliases(version) {
  const app = join(root, 'apps', version);
  const js = join(app, 'app/javascript');
  const appRequire = createRequire(join(app, 'package.json'));
  return { name: `${version}-vite-aliases`, setup(builder) {
    const fromSource = (path, kind) => builder.resolve(`./${path}`, { resolveDir: js, kind });
    builder.onResolve({ filter: /^(~|@)\// }, args => fromSource(args.path.slice(2).replace(/\?react$/, ''), args.kind));
    builder.onResolve({ filter: /^(mastodon|images|styles)(\/|$)/ }, args => (args.pluginData?.fromSource ? undefined : fromSource(args.path.replace(/\?react$/, ''), args.kind)));
    builder.onResolve({ filter: /\.svg\?react$/ }, args => builder.resolve(args.path.replace(/\?react$/, ''), { resolveDir: args.resolveDir, kind: args.kind }));
    builder.onResolve({ filter: /^intl-messageformat$/ }, () => ({ path: appRequire.resolve('intl-messageformat') }));
    // Supplied by Vite itself at build time.
    builder.onResolve({ filter: /^vite\/modulepreload-polyfill$/ }, () => ({ path: 'empty', namespace: 'vite-virtual' }));
    builder.onLoad({ filter: /.*/, namespace: 'vite-virtual' }, () => ({ contents: '', loader: 'js' }));
  } };
}

// v1–v4's language list is generated at build time (scripts/locales.mjs, which
// also writes files); tests use a two-language list of the same shape.
const testLocales = { name: 'test-locales', setup(builder) {
  builder.onResolve({ filter: /^old-mastodon:locales$/ }, () => ({ path: 'locales', namespace: 'test-locales' }));
  builder.onLoad({ filter: /.*/, namespace: 'test-locales' }, () => ({ contents: 'export default [{"code":"en","label":"English","dir":"ltr"},{"code":"de","label":"Deutsch","dir":"ltr"}];', loader: 'js' }));
} };

const plugins = version => {
  if (version === 'v1') return [testLocales, v1Compat()];
  if (['v2', 'v3', 'v4'].includes(version)) return [testLocales, modernCompat(version)];
  if (version === 'v4.3') return [v43Compat()];
  return [viteAliases(version)];
};

// Compiles `source` (an ES module that imports from the version's code, resolved
// from apps/<version>/) and imports it.
export async function loadVersion(version, source) {
  const result = await build({
    stdin: { contents: source, resolveDir: join(root, 'apps', version), loader: 'tsx', sourcefile: `${version}-contract-entry.tsx` },
    bundle: true, write: false, format: 'esm', platform: 'browser', target: 'es2022', logLevel: 'silent',
    // 4.3+ use React's automatic JSX runtime (Vite's React plugin; esbuild for 4.3).
    ...(isWorkspace(version) ? { jsx: 'automatic' } : {}),
    plugins: plugins(version),
    loader: { '.js': 'jsx', '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl', '.gif': 'dataurl', '.woff': 'empty', '.woff2': 'empty', '.mp3': 'empty', '.ogg': 'empty', '.wasm': 'empty', '.scss': 'empty', '.css': 'empty' },
    define: {
      'process.env.NODE_ENV': '"production"',
      'process.env.CDN_HOST': JSON.stringify(`/old_mastodon/${version}`),
      'import.meta.env.DEV': 'false', 'import.meta.env.PROD': 'true', 'import.meta.env.SSR': 'false', 'import.meta.env.MODE': '"production"',
      __OLD_MASTODON_UPSTREAM_VERSION__: '"test"',
      // Vite's import.meta.glob (locale and emoji file lists in 4.7+): an empty
      // list here; these tests pass their own messages and load no data files.
      'import.meta.glob': '__oldMastodonTestGlob',
    },
    banner: { js: 'const __oldMastodonTestGlob = () => ({});' },
  });
  const code = result.outputFiles[0].text;
  mkdirSync(cache, { recursive: true });
  const file = join(cache, `${version}-${createHash('sha256').update(code).digest('hex').slice(0, 16)}.mjs`);
  writeFileSync(file, code);
  return import(pathToFileURL(file).href);
}

// A DOM for code that needs one. Node's own fetch, URL, crypto and timers stay;
// XMLHttpRequest is left out so axios uses its fetch adapter over the network.
export function installDom(url = 'http://127.0.0.1:4187/old_mastodon/v4.7/') {
  const { window } = new JSDOM('<!doctype html><html><head></head><body></body></html>', { url, pretendToBeVisual: true });
  const keep = new Set(['XMLHttpRequest', 'fetch', 'Request', 'Response', 'Headers', 'FormData', 'Blob', 'File', 'URL', 'URLSearchParams', 'AbortController', 'AbortSignal', 'TextEncoder', 'TextDecoder', 'crypto', 'performance', 'console', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'queueMicrotask', 'structuredClone', 'atob', 'btoa', 'Event', 'EventTarget']);
  // Collect the window's properties, including any on its prototype chain.
  const keys = new Set();
  for (let object = window; object && object !== Object.prototype; object = Object.getPrototypeOf(object)) {
    for (const key of Object.getOwnPropertyNames(object)) keys.add(key);
  }
  for (const key of keys) {
    if (key === 'constructor') continue;
    if (keep.has(key) || key in globalThis && key !== 'navigator' && key !== 'location') continue;
    let value;
    try { value = window[key]; } catch { continue; }
    // Window methods (addEventListener, getComputedStyle...) must run on jsdom's
    // window, not on Node's global object; classes are copied as they are.
    if (typeof value === 'function' && !/^[A-Z]/.test(key)) value = value.bind(window);
    try { Object.defineProperty(globalThis, key, { value, configurable: true, writable: true }); } catch { /* read-only in Node */ }
  }
  for (const key of ['window', 'self']) Object.defineProperty(globalThis, key, { value: globalThis, configurable: true, writable: true });
  // React's renderer schedules work through a MessageChannel. In Node an open
  // message port keeps the process alive, so these ports don't hold it open.
  const NodeMessageChannel = globalThis.MessageChannel;
  globalThis.MessageChannel = class MessageChannel extends NodeMessageChannel {
    constructor() {
      super();
      for (const port of [this.port1, this.port2]) {
        let handler = null;
        Object.defineProperty(port, 'onmessage', { configurable: true, get: () => handler, set: listener => {
          if (handler) port.removeEventListener('message', handler);
          handler = listener;
          if (listener) { port.addEventListener('message', listener); port.start(); }
          port.unref();
        } });
      }
    }
  };
  for (const key of ['document', 'location', 'navigator', 'sessionStorage', 'localStorage', 'history']) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
  }
  return window;
}

// A tiny HTTP server: routes map "METHOD /path" to (request) => { status, headers, body }.
// Every request is recorded with its headers.
export async function startServer(routes) {
  const requests = [];
  const server = createServer((request, response) => {
    const url = new URL(request.url, 'http://localhost');
    requests.push({ method: request.method, path: url.pathname, search: url.search, headers: request.headers });
    const handler = routes[`${request.method} ${url.pathname}`];
    const { status = 200, headers = {}, body = null } = handler ? handler(request, url) : { status: 404, body: { error: 'Not found' } };
    response.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', ...headers });
    response.end(body === null ? '' : JSON.stringify(body));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const origin = `http://127.0.0.1:${server.address().port}`;
  return { origin, requests, close: () => new Promise(done => server.close(done)) };
}

// Server data as a current Mastodon sends it (fields trimmed to what matters).
export const sampleAccount = (id = '1001') => ({
  id, username: 'alice', acct: 'alice', display_name: 'Alice Example', locked: false, bot: false, group: false,
  note: '<p>Hello <script>window.__pwned=1</script>there</p>', url: 'https://example.social/@alice',
  avatar: 'https://example.social/a.png', avatar_static: 'https://example.social/a.png',
  header: 'https://example.social/h.png', header_static: 'https://example.social/h.png',
  followers_count: 3, following_count: 4, statuses_count: 5, created_at: '2026-01-01T00:00:00.000Z',
  emojis: [], fields: [{ name: 'Site', value: '<a href="javascript:alert(1)">x</a>', verified_at: null }],
});
export const sampleStatus = (id = '2001') => ({
  id, created_at: '2026-12-01T10:00:00.000Z', in_reply_to_id: null, in_reply_to_account_id: null,
  sensitive: false, spoiler_text: '', visibility: 'public', language: 'en',
  uri: `https://example.social/statuses/${id}`, url: `https://example.social/@alice/${id}`,
  replies_count: 0, reblogs_count: 2, favourites_count: 1, favourited: false, reblogged: false, muted: false, bookmarked: false,
  content: '<p>A post <img src="x" onerror="window.__pwned=1"></p>', reblog: null, application: null,
  account: sampleAccount(), media_attachments: [], mentions: [], tags: [], emojis: [], card: null, poll: null,
});
