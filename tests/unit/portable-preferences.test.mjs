import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { applyPreferences, collectPreferences } from '../../site/settings/preferences.mjs';

const header = { format: 'old-mastodon-preferences', version: 1 };
const languages = ['en', 'fr'];
const items = new Map();
const web = 'old-mastodon:web-settings';
const account = 'old-mastodon:v4.7:settings:example.org:1';
beforeEach(() => {
  items.clear();
  globalThis.localStorage = {
    getItem: key => items.get(key) ?? null,
    setItem: (key, value) => items.set(key, String(value)),
    removeItem: key => items.delete(key),
    key: i => [...items.keys()][i],
    get length() { return items.size; },
  };
  globalThis.window = { oldMastodonAppearance: { chosen: () => localStorage.getItem('old-mastodon:color-scheme') } };
});

test('partial file keeps other local choices and credentials, explicit null clears the account layout', () => {
  items.set(account, JSON.stringify({ pagesAdvancedLayout: true, other: 42 }));
  items.set(web, JSON.stringify({ future: true, boost_modal: true }));
  items.set('old-mastodon:layout', 'single');
  items.set('old-mastodon:v4.7:locale', 'en');
  items.set('remotestorage:dropbox', 'private');
  applyPreferences({ ...header, layout: null, versionLanguages: { v3: 'fr' }, web: { reduce_motion: false, boost_modal: null } }, languages);
  const backup = collectPreferences();
  assert.equal(backup.web.reduce_motion, false);
  assert.equal(backup.web.boost_modal, null);
  assert.equal(backup.versionLanguages.v3, 'fr');
  assert.equal(backup.versionLanguages['v4.7'], 'en');
  assert.equal(backup.layout, null);
  assert.deepEqual(JSON.parse(items.get(account)), { other: 42 });
  assert.deepEqual(JSON.parse(items.get(web)), { future: true, reduce_motion: false });
  assert.equal(items.get('remotestorage:dropbox'), 'private');
  assert.doesNotMatch(JSON.stringify(backup), /private|future/);
});

test('a storage write failure rolls back earlier fields of the same import', () => {
  items.set('old-mastodon:locale', 'en');
  const previous = new Map(items);
  const write = localStorage.setItem;
  localStorage.setItem = (key, value) => {
    if (key === web) throw new Error('QuotaExceededError');
    write(key, value);
  };
  assert.throws(() => applyPreferences({ ...header, language: 'fr', layout: 'advanced', web: { boost_modal: true } }, languages), /QuotaExceeded/);
  assert.deepEqual(items, previous);
});
