import { withCompatibilityNotice, respectRateLimit, rememberRateLimit } from './compatibility';
import axios from 'axios';
import { isBlurhashValid } from 'blurhash';
import DOMPurify from 'dompurify';
import LinkHeader from 'http-link-header';
export const getLinks = response => response.headers.link ? LinkHeader.parse(response.headers.link) : { refs:[] };

// Current servers use opaque string IDs. Sanitize HTML before the old reducers
// decorate it with emoji; keep the original actions and normalization pipeline.
export function normalizeResponse(value) {
  if (Array.isArray(value)) return value.map(normalizeResponse);
  if (!value || typeof value !== 'object') return value;
  return withCompatibilityNotice(Object.fromEntries(Object.entries(value).map(([key, entry]) => {
    if (key === 'blurhash' && entry && !isBlurhashValid(entry).result) return [key, null];
    if (['content', 'note'].includes(key) && typeof entry === 'string') return [key, DOMPurify.sanitize(entry, {USE_PROFILES:{html:true}})];
    if ((key === 'id' || key.endsWith('_id')) && entry !== null) return [key, String(entry)];
    return [key, normalizeResponse(entry)];
  })));
}
export default function api(getState) {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v4:session'));
  const client = axios.create({baseURL:session.origin, timeout:20000, headers:{Authorization:`Bearer ${getState ? getState().getIn(['meta','access_token'], session.token) : session.token}`}});
  client.interceptors.request.use(config => {
    respectRateLimit(config);
    const url = new URL(config.url, session.origin);
    if (url.origin !== session.origin) throw new Error('Refusing to send credentials to another instance.');
    if (url.pathname === '/api/v1/search') url.pathname = '/api/v2/search';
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
