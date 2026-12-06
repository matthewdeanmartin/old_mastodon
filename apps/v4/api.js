import { withCompatibilityNotice, respectRateLimit, rememberRateLimit, SUPPORTED_NOTIFICATION_TYPES } from './compatibility';
import { installCompatibleGets } from '../adapter-backfill/compatible-gets.mjs';
import axios from 'axios';
import { t } from '../adapter-i18n/intl.mjs';
import { isBlurhashValid } from 'blurhash';
import DOMPurify from 'dompurify';
import LinkHeader from 'http-link-header';
import { sanitizeServerData } from '../adapter-safety/server-data.mjs';
export const getLinks = response => response.headers.link ? LinkHeader.parse(response.headers.link) : { refs:[] };

// Current servers use opaque string IDs. Sanitize HTML before the old reducers
// decorate it with emoji; keep the original actions and normalization pipeline.
const EMBED_ATTRIBUTES=['src','width','height','allow','allowfullscreen','frameborder','scrolling','title','referrerpolicy'];
function sanitizeEmbed(html) {
  return DOMPurify.sanitize(html, {ALLOWED_TAGS:['iframe'], ALLOWED_ATTR:EMBED_ATTRIBUTES, ALLOWED_URI_REGEXP:/^https:\/\//i});
}

function normalize(value) {
  if (Array.isArray(value)) return value.map(normalize);
  if (!value || typeof value !== 'object') return value;
  return withCompatibilityNotice(Object.fromEntries(Object.entries(value).map(([key, entry]) => {
    if (key === 'blurhash' && entry && !isBlurhashValid(entry).result) return [key, null];
    if (['content', 'note'].includes(key) && typeof entry === 'string') return [key, DOMPurify.sanitize(entry, {USE_PROFILES:{html:true}})];
    // Link-preview embed code (oEmbed) is inserted as HTML. Servers sanitize it
    // since CVE-2023-36459; keep only plain iframes here too, in case a server
    // has not been updated.
    if (key === 'html' && typeof entry === 'string') return [key, sanitizeEmbed(entry)];
    if ((key === 'id' || key.endsWith('_id')) && entry !== null) return [key, String(entry)];
    return [key, normalize(entry)];
  })));
}
// Every API and streaming response: sanitized first (see
// ../adapter-safety/server-data.mjs), then normalized for this version.
export const normalizeResponse = value => normalize(sanitizeServerData(value));
export default function api(getState) {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v4:session'));
  const token = getState ? getState().getIn(['meta','access_token'], session.token) : session.token;
  // Guests (signed out) send no Authorization header.
  const client = axios.create({baseURL:session.origin, timeout:20000, headers:token ? {Authorization:`Bearer ${token}`} : {}});
  installCompatibleGets(client, axios.getAdapter);
  client.interceptors.request.use(config => {
    respectRateLimit(config);
    const url = new URL(config.url, session.origin);
    if (url.origin !== session.origin) throw new Error(t('old_mastodon.api.wrong_instance'));
    if (url.pathname === '/api/v1/search') url.pathname = '/api/v2/search';
    if ((config.method || 'get') === 'get' && /^\/api\/v1\/notifications(\/[^/]+)?$/.test(url.pathname) && !url.pathname.endsWith('/unread_count') && !url.searchParams.has('supported_types[]')) {
      for (const type of SUPPORTED_NOTIFICATION_TYPES) url.searchParams.append('supported_types[]', type);
    }
    if (config.method === 'put' && url.pathname.startsWith('/api/v1/media/') && config.data && !(config.data instanceof FormData)) {
      config.data = new URLSearchParams(config.data);
    }
    config.url = url.href;
    return config;
  });
  client.interceptors.response.use(response => {
    response.data = normalizeResponse(response.data);
    return response;
  }, rememberRateLimit);
  return client;
}
