import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

// Use the built route registry so every new translation and public article is checked.
const groups = JSON.parse(readFileSync('dist/public-pages.json', 'utf8'));
const pages = groups.flatMap(group => Object.entries(group));
pages.push(['en', 'settings/'], ['en', 'signed-in/'], ['en', 'agpl-3.0/']);
pages.push(['en', '404.html']);
for (const [lang, route] of pages) {
  const path = 'dist/' + (route.endsWith('.html') ? route : route + 'index.html');
  const { window } = new JSDOM(readFileSync(path, 'utf8'));
  const { document } = window;
  assert.equal(document.documentElement.lang, lang, path + ': page language');
  assert.ok(document.title.trim(), path + ': missing page title');
  assert.equal(document.querySelectorAll('main').length, 1, path + ': main landmark');
  assert.equal(document.querySelectorAll('main h1').length, 1, path + ': main heading');
  assert.equal(document.querySelectorAll('img:not([alt])').length, 0, path + ': missing image alt');
  const ids = [...document.querySelectorAll('[id]')].map(element => element.id);
  const unique = new Set(ids);
  assert.equal(unique.size, ids.length, path + ': duplicate ID');
  for (const attribute of ['aria-labelledby', 'aria-describedby', 'aria-controls', 'for']) {
    for (const element of document.querySelectorAll('[' + attribute + ']')) {
      for (const id of element.getAttribute(attribute).trim().split(/\s+/)) {
        assert.ok(unique.has(id), path + ': unresolved ' + attribute + '="' + id + '"');
      }
    }
  }
  window.close();
}
console.log('Checked accessible HTML structure on ' + pages.length + ' shell pages.');
