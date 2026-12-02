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

test('landing page translations only fill known keys with real text',()=>{
  for(const name of readdirSync('site/messages').filter(name=>name.endsWith('.json') && name!=='en.json')) {
    const messages=JSON.parse(readFileSync(`site/messages/${name}`,'utf8'));
    for(const [key,value] of Object.entries(messages)) {
      assert.ok(key in english,`${name}: "${key}" is not an English key`);
      assert.ok(typeof value==='string' && value.trim(),`${name}: "${key}" is empty`);
    }
  }
});
