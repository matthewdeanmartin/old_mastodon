// Server responses are untrusted here. People can sign in to any server, and
// the old interfaces render server data with the assumptions of their day: they
// trust the server to have sanitized HTML and links. A hostile or compromised
// server could otherwise run script on this site, where other versions'
// sign-ins (and, in hosted mode, a shared sign-in) live.
//
// Every version passes API and streaming data through sanitizeServerData() at
// its boundary. It changes nothing a well-behaved Mastodon server sends: the
// server's own sanitizer is stricter than this.
// Tested by tests/e2e/hostile-content.spec.cjs.
import DOMPurify from 'dompurify';

// Fields holding server-rendered HTML.
const HTML_FIELDS = new Set(['content', 'note']);
// Fields holding a link or image address.
const URL_FIELDS = new Set([
  'url', 'avatar', 'avatar_static', 'header', 'header_static', 'static_url', 'preview_url', 'remote_url', 'text_url',
  'website', 'author_url', 'provider_url', 'embed_url', 'image', 'preview_remote_url',
]);
const EMBED_ATTRIBUTES = ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'scrolling', 'title', 'referrerpolicy'];

export const sanitizeHtml = html => DOMPurify.sanitize(html, { USE_PROFILES: { html: true }, FORBID_TAGS: ['form', 'style'], FORBID_ATTR: ['style'] });
// Link-preview embed code: only a plain https iframe survives.
export const sanitizeEmbed = html => DOMPurify.sanitize(html, { ALLOWED_TAGS: ['iframe'], ALLOWED_ATTR: EMBED_ATTRIBUTES, ALLOWED_URI_REGEXP: /^https:\/\//i });
// Only absolute http(s) addresses. Anything else (javascript:, data:, broken
// attribute text) becomes about:invalid, which goes nowhere but still parses as
// a URL, so interface code that reads it doesn't break.
const INERT_URL = 'about:invalid';
export function safeUrl(value) {
  if (typeof value !== 'string' || value === '') return value;
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !/["'<>\s]/.test(value) ? value : INERT_URL;
  } catch { return INERT_URL; }
}

// Sanitizes in place (and returns) a parsed API or streaming response.
export function sanitizeServerData(value) {
  if (Array.isArray(value)) { value.forEach(sanitizeServerData); return value; }
  if (!value || typeof value !== 'object') return value;
  for (const [key, entry] of Object.entries(value)) {
    if (typeof entry === 'string') {
      if (HTML_FIELDS.has(key)) value[key] = sanitizeHtml(entry);
      else if (key === 'html') value[key] = sanitizeEmbed(entry);
      else if (URL_FIELDS.has(key)) value[key] = safeUrl(entry);
    } else if (key === 'fields' && Array.isArray(entry)) {
      // Profile fields: the value is HTML.
      for (const field of entry) if (field && typeof field.value === 'string') field.value = sanitizeHtml(field.value);
    } else if (entry && typeof entry === 'object') {
      sanitizeServerData(entry);
    }
  }
  return value;
}
