import { sanitizeServerData } from '../adapter-safety/server-data.mjs';

// Mastodon's newer web apps read some fields without checking they exist:
// `tagged_collections` on posts (5.0), `quotes_count` on posts (4.5+; added to
// the boost count, which shows NaN without it) and `authors` on link cards
// (4.3+). Servers older than those releases leave them out, which can stop
// posts from loading at all. Fill in empty values, changing nothing a server
// did send.
const isPost = value => 'account' in value && 'visibility' in value && 'content' in value;
const isLinkCard = value => 'url' in value && 'provider_name' in value;

// Every API and streaming response: sanitized first (see
// ../adapter-safety/server-data.mjs), then completed with defaults.
export function withServerDefaults(value) {
  return fillDefaults(sanitizeServerData(value));
}

function fillDefaults(value) {
  if (Array.isArray(value)) {
    value.forEach(fillDefaults);
  } else if (value && typeof value === 'object') {
    if (isPost(value) && !Array.isArray(value.tagged_collections)) value.tagged_collections = [];
    if (isPost(value) && typeof value.quotes_count !== 'number') value.quotes_count = 0;
    if (isLinkCard(value) && !Array.isArray(value.authors)) value.authors = [];
    // Streaming messages carry their post or notification as a JSON string.
    if (typeof value.event === 'string' && typeof value.payload === 'string' && value.payload.startsWith('{')) {
      try { value.payload = JSON.stringify(withServerDefaults(JSON.parse(value.payload))); } catch { /* Leave as sent. */ }
    }
    for (const entry of Object.values(value)) if (entry && typeof entry === 'object') fillDefaults(entry);
  }
  return value;
}
