// Mastodon's website-only settings: the ones Mastodon keeps on your server and
// hands only to its own web pages (no API returns them). Old Mastodon lets you
// choose them in Client settings instead; they're kept in this browser and used
// by every version that originally read them. With nothing chosen, each version
// keeps its own behaviour.
const KEY = 'old-mastodon:web-settings';
const ALL = ['v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];
const from = first => ALL.slice(ALL.indexOf(first));
const BOOL = ['true', 'false'];

// id: Mastodon's setting name. meta: the initial-state key a version reads it as
// (when that differs from id). options: the values offered ('' = the original).
export const WEB_SETTINGS = [
  { id: 'reduce_motion', versions: from('v2'), options: BOOL },
  { id: 'boost_modal', versions: from('v1'), options: BOOL },
  { id: 'delete_modal', versions: from('v1'), options: BOOL },
  { id: 'unfollow_modal', versions: ['v2', 'v3', 'v4'], options: BOOL },
  { id: 'missing_alt_text_modal', versions: ['v4.7', 'v5'], options: BOOL },
  { id: 'quick_boosting', versions: ['v4.7', 'v5'], options: BOOL },
  { id: 'disable_swiping', versions: from('v3'), options: BOOL },
  { id: 'use_blurhash', versions: from('v3'), options: BOOL },
  { id: 'use_pending_items', versions: from('v3'), options: BOOL },
  { id: 'crop_images', versions: ['v3', 'v4'], options: BOOL },
  { id: 'show_trends', versions: from('v3'), meta: { v3: 'trends', v4: 'trends' }, options: BOOL },
  { id: 'disable_hover_cards', versions: from('v4.3'), options: BOOL },
  { id: 'show_stats_in_feed', versions: ['v5'], options: BOOL },
  { id: 'emoji_style', versions: ['v4.7', 'v5'], options: ['auto', 'twemoji', 'native'] },
];

// "v2–v5", "v4.7, v5", "v5": for the "Used by" note.
export function versionRange(versions) {
  if (versions.length === 1) return versions[0];
  const contiguous = ALL.slice(ALL.indexOf(versions[0]), ALL.indexOf(versions[versions.length - 1]) + 1).length === versions.length;
  return contiguous && versions.length > 2 ? `${versions[0]}–${versions[versions.length - 1]}` : versions.join(', ');
}

function stored() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) || '{}');
    return value && typeof value === 'object' ? value : {};
  } catch { return {}; }
}

// What's chosen for one setting, as its option string ('' = the original).
export function webSettingChoice(id) {
  const setting = WEB_SETTINGS.find(item => item.id === id);
  const value = stored()[id];
  return setting && value !== undefined && setting.options.includes(String(value)) ? String(value) : '';
}

export function chooseWebSetting(id, value) {
  const setting = WEB_SETTINGS.find(item => item.id === id);
  if (!setting) return;
  const choices = stored();
  if (value === '' || !setting.options.includes(value)) delete choices[id];
  else choices[id] = setting.options === BOOL ? value === 'true' : value;
  try { localStorage.setItem(KEY, JSON.stringify(choices)); } catch { /* Ignore. */ }
}

// At start-up: the chosen values one version reads, keyed as its initial state
// expects them (spread over its meta).
export function webSettings(version) {
  const choices = stored();
  const meta = {};
  for (const setting of WEB_SETTINGS) {
    if (!setting.versions.includes(version) || !(setting.id in choices)) continue;
    const value = choices[setting.id];
    if (!setting.options.includes(String(value))) continue;
    meta[setting.meta?.[version] || setting.id] = value;
  }
  return meta;
}
