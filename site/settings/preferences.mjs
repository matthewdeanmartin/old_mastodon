import { LAYOUTS, layoutChoice, resetAccountLayouts } from '../../apps/adapter-layout/layout.mjs';
import { WEB_SETTINGS, webSettingChoice } from '../../apps/adapter-settings/web-settings.mjs';

export const VERSIONS = ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];
export const MAX_FILE_BYTES = 65536;
const format = 'old-mastodon-preferences';
const webKey = 'old-mastodon:web-settings';
const localeKey = version => version ? `old-mastodon:${version}:locale` : 'old-mastodon:locale';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
export class UnsupportedFormatVersion extends Error {}

function webValue(setting) {
  const choice = webSettingChoice(setting.id);
  if (!choice) return null;
  return setting.options.includes('true') ? choice === 'true' : choice;
}

// Browser storage also contains OAuth tokens, registered apps and push subscriptions.
export function collectPreferences() {
  return {
    format, version: 1, language: localStorage.getItem(localeKey()),
    appearance: window.oldMastodonAppearance.chosen(), layout: layoutChoice(),
    versionLanguages: Object.fromEntries(VERSIONS.map(version => [version, localStorage.getItem(localeKey(version))])),
    web: Object.fromEntries(WEB_SETTINGS.map(setting => [setting.id, webValue(setting)])),
  };
}

// Missing fields retain their local values. Only an explicit null restores defaults.
export function readPreferences(data, languages) {
  if (!object(data) || data.format !== format || !Number.isInteger(data.version) || data.version < 1) throw new Error('Invalid preferences file');
  if (data.version !== 1) throw new UnsupportedFormatVersion();
  const read = (source, key, valid, dest) => {
    if (!Object.hasOwn(source, key)) return;
    const value = source[key];
    if (value !== null && !valid(value)) throw new Error('Invalid preference ' + key);
    dest[key] = value;
  };
  const patch = { web: {}, versionLanguages: {} };
  const language = code => languages.includes(code);
  read(data, 'language', language, patch);
  read(data, 'layout', value => LAYOUTS.includes(value), patch);
  read(data, 'appearance', value => ['auto', 'light', 'dark'].includes(value), patch);
  for (const key of ['versionLanguages', 'web']) {
    if (Object.hasOwn(data, key) && !object(data[key])) throw new Error('Invalid preference group ' + key);
  }
  for (const version of VERSIONS) read(data.versionLanguages ?? {}, version, language, patch.versionLanguages);
  for (const setting of WEB_SETTINGS) {
    const valid = value => setting.options.includes('true') ? typeof value === 'boolean' : setting.options.includes(value);
    read(data.web ?? {}, setting.id, valid, patch.web);
  }
  return patch;
}

// Used for comparison and for updating a remote file without deleting extensions
// written by a newer Old Mastodon release.
export function mergePreferences(base, updates) {
  return { ...base, ...updates, versionLanguages: { ...base.versionLanguages, ...updates.versionLanguages },
    web: { ...base.web, ...updates.web } };
}

export function applyPreferences(data, languages) {
  const patch = readPreferences(data, languages);
  const changes = new Map();
  if ('language' in patch) changes.set(localeKey(), patch.language);
  if ('appearance' in patch) changes.set('old-mastodon:color-scheme', patch.appearance);
  if ('layout' in patch) changes.set('old-mastodon:layout', patch.layout);
  if (patch.layout === null) {
    for (const [key, value] of resetAccountLayouts()) changes.set(key, value);
  }
  for (const [version, value] of Object.entries(patch.versionLanguages)) changes.set(localeKey(version), value);
  if (Object.keys(patch.web).length) {
    const choices = JSON.parse(localStorage.getItem(webKey) || '{}');
    if (!object(choices)) throw new Error('Invalid stored website preferences');
    for (const [id, value] of Object.entries(patch.web)) {
      if (value === null) delete choices[id];
      else choices[id] = value;
    }
    changes.set(webKey, JSON.stringify(choices));
  }

  const undo = new Map();
  const write = (key, value) => value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value);
  try {
    for (const [key, value] of changes) {
      const previous = localStorage.getItem(key);
      if (previous === value) continue;
      write(key, value);
      undo.set(key, previous);
    }
  } catch (error) {
    for (const [key, previous] of [...undo].reverse()) write(key, previous);
    throw error;
  }
}
