// Mastodon's website-only settings chosen in Client settings
// (apps/adapter-settings/web-settings.mjs).
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const items = new Map();
globalThis.localStorage = {
  getItem: key => (items.has(key) ? items.get(key) : null),
  setItem: (key, value) => items.set(key, String(value)),
  removeItem: key => items.delete(key),
};
const { WEB_SETTINGS, chooseWebSetting, versionRange, webSettingChoice, webSettings } = await import('../../apps/adapter-settings/web-settings.mjs');
beforeEach(() => items.clear());

test('nothing chosen: every version keeps its own values', () => {
  for (const version of ['v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5']) assert.deepEqual(webSettings(version), {});
  assert.equal(webSettingChoice('boost_modal'), '');
});

test('a choice reaches only the versions that read it, under their own key', () => {
  chooseWebSetting('boost_modal', 'true');
  chooseWebSetting('show_trends', 'false');
  chooseWebSetting('emoji_style', 'native');
  assert.deepEqual(webSettings('v1'), { boost_modal: true });
  assert.deepEqual(webSettings('v3'), { boost_modal: true, trends: false });
  assert.deepEqual(webSettings('v4.3'), { boost_modal: true, show_trends: false });
  assert.deepEqual(webSettings('v5'), { boost_modal: true, show_trends: false, emoji_style: 'native' });
  assert.equal(webSettingChoice('boost_modal'), 'true');
});

test('choosing the original forgets it; unknown or bad values are ignored', () => {
  chooseWebSetting('delete_modal', 'false');
  chooseWebSetting('delete_modal', '');
  chooseWebSetting('emoji_style', 'sparkly');
  chooseWebSetting('not_a_setting', 'true');
  assert.deepEqual(webSettings('v5'), {});
  items.set('old-mastodon:web-settings', JSON.stringify({ reduce_motion: 'yes', crop_images: false }));
  assert.deepEqual(webSettings('v4'), { crop_images: false });
  items.set('old-mastodon:web-settings', 'not json');
  assert.deepEqual(webSettings('v4'), {});
});

test('every setting has a label and a version note', () => {
  const en = JSON.parse(readFileSync(new URL('../../apps/adapter-i18n/messages/en.json', import.meta.url), 'utf8'));
  for (const setting of WEB_SETTINGS) {
    assert.ok(en[`old_mastodon.web.${setting.id}`], setting.id);
    for (const option of setting.options.filter(value => !['true', 'false'].includes(value))) assert.ok(en[`old_mastodon.web.${setting.id}.${option}`], option);
  }
  assert.equal(versionRange(['v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5']), 'v2–v5');
  assert.equal(versionRange(['v4.7', 'v5']), 'v4.7, v5');
  assert.equal(versionRange(['v5']), 'v5');
});
