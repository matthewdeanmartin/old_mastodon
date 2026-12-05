import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { checkLandingStrings } from '../../scripts/public-pages.mjs';

test('landing translations identify the locale and the missing string before rendering', () => {
  const english = { title: 'Old Mastodon', caption: 'Preview of {version}' };
  const template = '<a data-layout-message="single"></a>';
  const layout = { 'old_mastodon.layout.single': 'Une colonne' };
  const check = (messages, labels = layout) => checkLandingStrings('fr', messages, english, labels, template);
  assert.throws(() => check({ caption: english.caption }), /fr: title is missing/);
  assert.throws(() => check({ ...english, caption: '  ' }), /fr: caption is missing/);
  assert.throws(() => check({ ...english, caption: 'Aperçu de {name}' }), /caption has incorrect placeholders/);
  assert.throws(() => check(english, {}), /layout.single is missing/);
  assert.doesNotThrow(() => check(english));
});

test('built public page groups cover every catalog and only the two English guides', () => {
  const codes = readdirSync('site/messages').map(file => file.replace(/\.json$/, '')).sort();
  const [pickers, comparisons, ...guides] = JSON.parse(readFileSync('dist/public-pages.json', 'utf8'));
  assert.deepEqual(Object.keys(pickers).sort(), codes);
  assert.deepEqual(Object.keys(comparisons).sort(), codes);
  assert.deepEqual(guides, [{ en: 'use-the-old-mastodon-interface/' }, { en: 'install/' }]);
  for (const code of codes) {
    const folder = code === 'en' ? '' : code.toLowerCase() + '/';
    assert.equal(pickers[code], folder);
    assert.equal(comparisons[code], folder + 'versions/');
    for (const route of [pickers[code], comparisons[code]]) {
      const page = readFileSync('dist/' + route + 'index.html', 'utf8');
      assert.ok(page.includes('<html lang="' + code + '"'), route);
      assert.ok(page.includes('<!-- public-page-urls -->'), route);
      assert.ok(page.includes('Content-Security-Policy'), route);
      assert.ok(page.includes('href="./versions/"') || page.includes('href="../#version-v0"'), route);
    }
  }
});
