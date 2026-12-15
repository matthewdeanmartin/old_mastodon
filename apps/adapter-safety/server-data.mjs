// Server responses are untrusted here. People can sign in to any server, and
// the old interfaces render server data with the assumptions of their day: they
// trust the server to have sanitized HTML and links. A hostile or compromised
// server could otherwise run script on this site, where other versions'
// sign-ins (and, in hosted mode, a shared sign-in) live.
//
// Every version passes API and streaming data through sanitizeServerData() at
// its boundary. Normalize rich text here before the different renderers see it.
// Tested by tests/unit/server-html.test.mjs and tests/e2e/hostile-content.spec.cjs.
import DOMPurify from 'dompurify';

// Fields holding server-rendered HTML.
const HTML_FIELDS = new Set(['content', 'note']);
// Fields holding a link or image address.
const URL_FIELDS = new Set([
  'url', 'avatar', 'avatar_static', 'header', 'header_static', 'static_url', 'preview_url', 'remote_url', 'text_url',
  'website', 'author_url', 'provider_url', 'embed_url', 'image', 'preview_remote_url',
]);
const EMBED_ATTRIBUTES = ['src', 'width', 'height', 'allow', 'allowfullscreen', 'frameborder', 'scrolling', 'title', 'referrerpolicy'];

// Mastodon v4.7.7 lib/sanitize_ext/sanitize_config.rb, MASTODON_STRICT.
// Keep headings and table structure only long enough to recover readable text.
// The 4.7+ renderers otherwise discard an unsupported element's entire subtree.
const headings = ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'];
const containers = ['div', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'];
const attributes = {
  a: ['href', 'class', 'translate', 'rel'],
  span: ['class', 'translate'],
  p: ['class'],
  ol: ['start', 'reversed'],
  li: ['value'],
};
const linkScheme = /^(?:https?|dat|dweb|ipfs|ipns|ssb|gopher|xmpp|magnet|gemini):/i;
const allowedClass = /^(?:[hpue]-|dt-|(?:mention|hashtag|ellipsis|invisible|quote-inline)$)/;
const richText = {
  RETURN_DOM: true,
  ALLOWED_TAGS: [
    'p', 'br', 'span', 'a', 'del', 's', 'pre', 'blockquote', 'code', 'b', 'strong',
    'u', 'i', 'em', 'ul', 'ol', 'li', 'ruby', 'rt', 'rp', ...headings, ...containers,
  ],
  ALLOWED_ATTR: ['lang', ...Object.values(attributes).flat()],
  ALLOW_DATA_ATTR: false,
  ALLOW_ARIA_ATTR: false,
  // DOMPurify also checks non-URL attributes. Allow values without a scheme
  // here, then require an explicit permitted scheme on every surviving href.
  ALLOWED_URI_REGEXP: new RegExp(linkScheme.source + '|^[^:]*$', 'i'),
};

export function sanitizeHtml(html) {
  const body = DOMPurify.sanitize(html, richText);
  if (!body) return '';
  const doc = body.ownerDocument;
  // Work on sanitized nodes, never decode entities or reparse text as HTML.
  for (const node of body.querySelectorAll('*')) {
    const tag = node.localName;
    if (containers.includes(tag)) {
      if (node.nextSibling && ['div', 'caption', 'tr'].includes(tag)) node.after(doc.createElement('br'));
      if (['td', 'th'].includes(tag) && node.nextElementSibling?.matches('td, th')) node.after(' ');
      node.replaceWith(...node.childNodes);
      continue;
    }
    if (headings.includes(tag)) {
      const paragraph = doc.createElement('p');
      const strong = doc.createElement('strong');
      if (node.lang) strong.lang = node.lang;
      strong.append(...node.childNodes);
      paragraph.append(strong);
      node.replaceWith(paragraph);
      continue;
    }
    for (const name of node.getAttributeNames()) {
      if (name !== 'lang' && !attributes[tag]?.includes(name)) node.removeAttribute(name);
    }
    if (node.hasAttribute('class')) {
      const classes = [...node.classList].filter(token => allowedClass.test(token));
      if (classes.length) node.className = classes.join(' ');
      else node.removeAttribute('class');
    }
    if (node.getAttribute('translate') !== 'no') node.removeAttribute('translate');
    if (tag === 'a') {
      if (!linkScheme.test(node.getAttribute('href'))) {
        node.replaceWith(doc.createTextNode(node.textContent));
        continue;
      }
      // Preserve Mastodon's local hashtags and verified profile links.
      const semantic = ['tag', 'me'].filter(token => node.relList.contains(token));
      node.rel = [...semantic, 'nofollow', 'noopener'].join(' ');
      node.target = '_blank';
    }
  }
  return body.innerHTML;
}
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
