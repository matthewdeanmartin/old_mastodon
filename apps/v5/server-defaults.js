// Mastodon's newer web apps read some fields without checking they exist:
// `tagged_collections` on posts (5.0) and `authors` on link cards (4.3+).
// Servers older than those releases leave them out, which stops posts from
// loading at all. Fill in empty lists, changing nothing a server did send.
const isPost = value => 'account' in value && 'visibility' in value && 'content' in value;
const isLinkCard = value => 'url' in value && 'provider_name' in value;

export function withServerDefaults(value) {
  if (Array.isArray(value)) {
    value.forEach(withServerDefaults);
  } else if (value && typeof value === 'object') {
    if (isPost(value) && !Array.isArray(value.tagged_collections)) value.tagged_collections = [];
    if (isLinkCard(value) && !Array.isArray(value.authors)) value.authors = [];
    // Streaming messages carry their post or notification as a JSON string.
    if (typeof value.event === 'string' && typeof value.payload === 'string' && value.payload.startsWith('{')) {
      try { value.payload = JSON.stringify(withServerDefaults(JSON.parse(value.payload))); } catch { /* Leave as sent. */ }
    }
    for (const entry of Object.values(value)) if (entry && typeof entry === 'object') withServerDefaults(entry);
  }
  return value;
}
