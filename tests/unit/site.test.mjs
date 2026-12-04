import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';

const html=readFileSync('site/index.html','utf8');
const english=JSON.parse(readFileSync('site/messages/en.json','utf8'));
const unescape=text=>text.replaceAll('&amp;','&');

test('landing page English catalog matches the page text',()=>{
  for(const [,key,text] of html.matchAll(/data-i18n="([a-z0-9_]+)"[^>]*>([^<]*)</g)) {
    assert.equal(english[key],unescape(text),`site/messages/en.json "${key}" must match index.html`);
  }
  for(const [,key] of html.matchAll(/data-i18n-label="([a-z0-9_]+)"/g)) assert.ok(english[key],key);
  assert.equal(english.description,html.match(/<meta name="description" content="([^"]*)"/)[1]);
  assert.ok(english.browser_language);
});

test('landing page translations cover every key and preserve placeholders',()=>{
  const placeholders=text=>Array.from(text.matchAll(/\{(\w+)\}/g),match=>match[1]).sort();
  for(const name of readdirSync('site/messages').filter(name=>name.endsWith('.json') && name!=='en.json')) {
    const messages=JSON.parse(readFileSync(`site/messages/${name}`,'utf8'));
    assert.deepEqual(Object.keys(messages).sort(),Object.keys(english).sort(),name);
    for(const [key,value] of Object.entries(english)) {
      const translated=messages[key];
      assert.ok(typeof translated==='string' && translated.trim(),`${name}: "${key}" is empty`);
      assert.deepEqual(placeholders(translated),placeholders(value),`${name}: "${key}" has different placeholders`);
    }
  }
});
