// Mastodon v0 (2016) rendered its pages on the server. This reconstruction reads
// the same information from today's REST API instead.
import { compatibleGet } from '../adapter-backfill/compatible-gets.mjs';
import DOMPurify from 'dompurify';
import { sanitizeServerData } from '../adapter-safety/server-data.mjs';
import { t } from '../adapter-i18n/intl.mjs';

export const sessionKey = 'old-mastodon:v0:session';
export const session = () => JSON.parse(sessionStorage.getItem(sessionKey) || 'null');

function nextMaxId(link) {
  const next = (link || '').split(',').find(part => /rel="next"/.test(part));
  const url = next && next.match(/<([^>]+)>/)?.[1];
  return url ? new URL(url).searchParams.get('max_id') : null;
}

// Requests go only to the signed-in (or browsed) server, with its token if any.
export async function api(path, { method = 'GET', body, idempotencyKey } = {}) {
  const current = session();
  const url = new URL(path, current.origin);
  if (url.origin !== current.origin) throw new Error(t('old_mastodon.api.wrong_instance'));
  const headers = { Accept: 'application/json' };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  if (current.token) headers.Authorization = `Bearer ${current.token}`;
  // FormData (file uploads) sets its own content type; other bodies are JSON.
  const form = typeof FormData !== 'undefined' && body instanceof FormData;
  if (body && !form) headers['Content-Type'] = 'application/json';
  const read = async target => {
    const response = await fetch(target, { method, headers, body: body && (form ? body : JSON.stringify(body)), signal: AbortSignal.timeout(60000) });
    if (!response.ok) throw Object.assign(new Error(t('old_mastodon.session.request_failed', { status: response.status })), { status: response.status });
    return { data: await response.json(), next: nextMaxId(response.headers.get('link')) };
  };
  const response = method === 'GET' ? await compatibleGet(url, read) : await read(url);
  return { data: sanitizeServerData(response.data), next: response.next ?? null };
}

// Server HTML (posts, bios) is sanitized before display.
export const clean = html => DOMPurify.sanitize(html || '', { USE_PROFILES: { html: true } });
export const plainText = html => {
  const element = document.createElement('div');
  element.innerHTML = clean(html);
  return element.textContent || '';
};

// Ports of the original view helpers (app/helpers/stream_entries_helper.rb).
export const displayName = account => account.display_name?.trim() ? account.display_name : account.username;
export const properStatus = status => status.reblog || status;
export function entryClasses(status, { predecessor = false, successor = false, center = false } = {}) {
  return ['entry', status.reblog && 'entry-reblog', predecessor && 'entry-predecessor', successor && 'entry-successor', center && 'entry-center']
    .filter(Boolean).join(' ');
}
// Rails' time_ago_in_words, then "dd.mm.yyyy" for anything older than five days.
export function relativeTime(iso, now = Date.now()) {
  const date = new Date(iso);
  const minutes = Math.round((now - date) / 60000);
  if (minutes >= 5 * 24 * 60) {
    const pad = n => String(n).padStart(2, '0');
    return `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${date.getFullYear()}`;
  }
  if (minutes < 1) return 'less than a minute ago';
  if (minutes < 45) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
  if (minutes < 90) return 'about 1 hour ago';
  if (minutes < 1440) return `about ${Math.round(minutes / 60)} hours ago`;
  if (minutes < 2520) return '1 day ago';
  return `${Math.round(minutes / 1440)} days ago`;
}
