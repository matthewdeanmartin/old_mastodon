// What the signed-in server offers that a historical release predates
// (spec/FEATURE_BACKFILL.md). Read once at start-up from public endpoints the
// version already calls, then refined as API data arrives. Each version bundles
// its own copy of this module. Anything unknown keeps the release's original
// behaviour: a 500-character limit, no quotes, no translation.
const QUOTE_POLICIES = ['public', 'followers', 'nobody'];
const positive = (value, fallback) => Number.isSafeInteger(value) && value > 0 ? value : fallback;
const historicalDurations = [300, 1800, 3600, 21600, 86400, 259200, 604800];

function composerLimits(configuration = {}) {
  const statuses = configuration?.statuses || {};
  const polls = configuration?.polls || {};
  const min = positive(polls.min_expiration, historicalDurations[0]);
  const max = positive(polls.max_expiration, Math.max(min, historicalDurations.at(-1)));
  const durations = historicalDurations.filter(seconds => seconds >= min && seconds <= max);
  if (!durations.length) durations.push(min);
  return {
    urlChars: positive(statuses.characters_reserved_per_url, 23),
    maxChars: positive(statuses.max_characters, 500),
    maxAttachments: Number.isSafeInteger(statuses.max_media_attachments) && statuses.max_media_attachments >= 0 ? statuses.max_media_attachments : 4,
    maxOptions: positive(polls.max_options, 4),
    maxOptionChars: positive(polls.max_characters_per_option, 50),
    pollDurations: durations,
    defaultPollDuration: durations.find(seconds => seconds >= 86400) ?? durations.at(-1),
  };
}
const features = { ...composerLimits(), quotes: false, defaultQuotePolicy: 'public', translation: false };
const listeners = new Set();
const emit = () => { for (const listener of listeners) listener(features); };

export const serverFeatures = () => features;

export function subscribeServerFeatures(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// `instance`: GET /api/v2/instance (or null). `preferences`: GET
// /api/v1/preferences. `account`: verify_credentials, with its `source`.
export function applyServerFeatures({ instance, preferences, account } = {}) {
  if (instance) Object.assign(features, composerLimits(instance.configuration));
  if (instance?.configuration?.translation?.enabled === true) features.translation = true;
  const policy = preferences?.['posting:default:quote_policy'] ?? account?.source?.quote_policy;
  if (QUOTE_POLICIES.includes(policy)) { features.quotes = true; features.defaultQuotePolicy = policy; }
  // Mastodon 4.5 (API version 7) added quote posts.
  if (Number(instance?.api_versions?.mastodon) >= 7) features.quotes = true;
  emit();
  return features;
}

// Called for every object in an API or streaming response. Servers that support
// quote posts include a `quote` field (often null) on every post.
export function noteServerData(value) {
  if (features.quotes || !value || typeof value !== 'object' || !('quote' in value) || !value.account || typeof value.content !== 'string') return;
  features.quotes = true;
  emit();
}
