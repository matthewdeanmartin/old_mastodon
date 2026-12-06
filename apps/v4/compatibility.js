import { noteServerData } from '../adapter-backfill/server-features.mjs';
import { instanceUrl } from './navigation';
import { t, escapeHtml } from '../adapter-i18n/intl.mjs';
import DOMPurify from 'dompurify';

// Notification types this version's original notification component renders.
// Sent as supported_types[] so newer servers (5.0+) add a localized fallback
// title/summary for rarer types this version cannot display.
export const SUPPORTED_NOTIFICATION_TYPES = ['mention','reblog','favourite','follow','poll','follow_request','status','update','quote','quoted_update','severed_relationships','moderation_warning','annual_report','admin.sign_up','admin.report'];

// The original reducers keep only the fields they know, so fallbacks are kept
// here by notification ID for the server-notification placeholder to read.
const fallbacks = new Map();
export function rememberNotificationFallback(value) {
  if (!value || typeof value.type !== 'string' || !value.id || !value.fallback || typeof value.fallback !== 'object') return;
  const clean = text => typeof text === 'string' && text.trim() ? DOMPurify.sanitize(text, {USE_PROFILES:{html:true}}) : null;
  const entry = {title:clean(value.fallback.title), summary:clean(value.fallback.summary)};
  if (!entry.title && !entry.summary) return;
  fallbacks.set(String(value.id), entry);
  if (fallbacks.size > 500) fallbacks.delete(fallbacks.keys().next().value);
}
export function notificationFallback(id) {
  return fallbacks.get(String(id)) || null;
}

// Explain newer server features without inventing replacement historical UI.
// Never render a quoted payload: its approval state may prohibit displaying it.
export function withCompatibilityNotice(status) {
  rememberNotificationFallback(status);
  if (!status.account || typeof status.content!=='string' || !status.id || status.pages_compatibility_notice) return status;
  const notices=[];
  noteServerData(status);
  const supported=['image','gifv','video','audio'];
  if (status.media_attachments?.some(media=>!supported.includes(media.type))) notices.push(t('old_mastodon.notice.unsupported_media'));
  if (!notices.length) return status;
  const path='/@'+encodeURIComponent(status.account.acct)+'/'+encodeURIComponent(status.id);
  const href=instanceUrl(path).replaceAll('&','&amp;').replaceAll('"','&quot;');
  return {...status,pages_compatibility_notice:true,
    media_attachments:status.media_attachments?.filter(media=>supported.includes(media.type)),
    content:status.content+'<p>'+notices.map(escapeHtml).join(' ')+' <a href="'+href+'" target="_blank" rel="noopener noreferrer">'+escapeHtml(t('old_mastodon.notice.view_on_server'))+'</a></p>'};
}

let retryAt=0;
function rateLimitError(seconds,config) {
  const message=t('old_mastodon.rate_limited',{seconds});
  return Object.assign(new Error(message),{config,rateLimitLocal:true,response:{status:429,data:{error:message},headers:{}}});
}
export function respectRateLimit(config) {
  if (Date.now()<retryAt) throw rateLimitError(Math.ceil((retryAt-Date.now())/1000),config);
  return config;
}
export function rememberRateLimit(error) {
  if (error.rateLimitLocal || error.response?.status!==429) return Promise.reject(error);
  const value=error.response.headers['retry-after'];
  const seconds=Number(value);
  const until=value && Number.isFinite(seconds) ? Date.now()+Math.max(1,seconds)*1000 : Date.parse(value);
  retryAt=Number.isFinite(until) ? Math.max(Date.now()+1000,until) : Date.now()+60000;
  return Promise.reject(rateLimitError(Math.ceil((retryAt-Date.now())/1000),error.config));
}
