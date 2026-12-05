import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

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
