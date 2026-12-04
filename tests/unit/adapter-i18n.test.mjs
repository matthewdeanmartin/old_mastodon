import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {frontendRoot,loadAdapterCatalogs,validateAdapterCatalogs,validateOverrides,messageArguments} from '../../scripts/locales.mjs';

const require=createRequire(import.meta.url);
const legacyVersions=['v1','v2','v3','v4'];
const versions=[...legacyVersions,'v4.3','v4.7','v5'];
const english={'old_mastodon.a':'Hello {name}','old_mastodon.b':'{n, plural, one {# day} other {# days}}'};
const base={english,upstreamKeys:new Set(['upstream.key']),codes:new Set(['ru'])};

test('the shipped adapter catalogs are valid and additive',()=>{
  const {english:shipped}=loadAdapterCatalogs(versions);
  assert.ok(Object.keys(shipped).length>0);
  for(const version of versions) {
    const upstream=JSON.parse(readFileSync(`${frontendRoot(version)}/mastodon/locales/en.json`,'utf8'));
    for(const key of Object.keys(shipped)) {
      assert.ok(key.startsWith('old_mastodon.'),key);
      assert.ok(!(key in upstream),`${key} shadows a ${version} upstream message`);
    }
  }
});

test('adapter validation accepts a matching translation',()=>{
  const translations={ru:{'old_mastodon.a':'Привет, {name}','old_mastodon.b':'{n, plural, one {# день} few {# дня} many {# дней} other {# дня}}'}};
  assert.deepEqual(validateAdapterCatalogs({...base,translations}),[]);
});

test('adapter validation rejects anything that could overwrite or break upstream text',()=>{
  const cases=[
    [{english:{...english,'upstream.key':'x'},translations:{}},/must start with|replaces an upstream/],
    [{translations:{xx:{}}},/not an upstream catalog code/],
    [{translations:{ru:{'old_mastodon.zzz':'x'}}},/not an English adapter key/],
    [{translations:{ru:{'old_mastodon.a':'  '}}},/is empty/],
    [{translations:{ru:{'old_mastodon.a':'Привет, {nom}'}}},/uses arguments/],
    [{translations:{ru:{'old_mastodon.a':'Привет, {name'}}},/does not parse/],
    [{translations:{ru:{'old_mastodon.b':'{count, plural, other {# дня}}'}}},/uses arguments/],
  ];
  for(const [input,pattern] of cases) {
    const errors=validateAdapterCatalogs({...base,...input});
    assert.ok(errors.some(error=>pattern.test(error)),JSON.stringify(input)+' -> '+JSON.stringify(errors));
  }
});

test('overrides must repair an existing upstream key, keep its arguments and give a reason',()=>{
  const upstreamEnglish={'status.x':'{count} replies'};
  assert.deepEqual(validateOverrides({code:'ru',upstreamEnglish,overrides:{'status.x':{message:'{count} ответов',reason:'Historical entry had a broken placeholder.'}}}),[]);
  assert.match(validateOverrides({code:'ru',upstreamEnglish,overrides:{'status.y':{message:'x',reason:'r'}}})[0],/not an upstream message/);
  assert.match(validateOverrides({code:'ru',upstreamEnglish,overrides:{'status.x':{message:'{count} ответов'}}})[0],/no reason/);
  assert.match(validateOverrides({code:'ru',upstreamEnglish,overrides:{'status.x':{message:'{n} ответов',reason:'r'}}})[0],/arguments/);
  assert.match(validateOverrides({code:'ru',upstreamEnglish,overrides:{'status.x':{source:'{count} comments',message:'{count} ответов',reason:'r'}}})[0],/English source changed/);
});

test('ICU arguments are collected from nested plural branches',()=>{
  assert.deepEqual(messageArguments('{a} {n, plural, one {# {b}} other {x}}'),['a','b','n']);
});

test('built locale packs carry adapter labels separately from upstream messages',async()=>{
  const {english,translations}=loadAdapterCatalogs(versions);
  // Translations may be partial; missing keys fall back to English.
  assert.ok(Object.keys(translations.ru).every(key=>key in english));
  for(const version of legacyVersions) {
    const manifest=JSON.parse(readFileSync(`dist/${version}/locales/manifest.json`,'utf8'));
    for(const {code} of manifest) {
      if(!translations[code]) continue;
      const label=`${version}/${code}`;
      const source=readFileSync(`dist/${version}/locales/${code}.js`,'utf8');
      const pack=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
      assert.deepEqual(pack.adapterMessages,translations[code],label);
      assert.equal(typeof pack.overrides,'object',label);
      assert.ok(Object.keys(pack.messages).every(key=>!key.startsWith('old_mastodon.')),label);
    }
  }
});

const bundled=await build({entryPoints:['apps/adapter-i18n/intl.mjs'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external'});
const intl={exports:{}};
new Function('module','exports','require',bundled.outputFiles[0].text)(intl,intl.exports,require);
const {t,setAdapterLocale,escapeHtml}=intl.exports;

test('runtime labels fall back to English per key and format plurals',()=>{
  setAdapterLocale('en',{});
  assert.equal(t('old_mastodon.rate_limited',{seconds:1}),'Your server asked us to slow down. Try again in 1 second. Your draft is still here.');
  assert.equal(t('old_mastodon.rate_limited',{seconds:5}),'Your server asked us to slow down. Try again in 5 seconds. Your draft is still here.');
  setAdapterLocale('ru',{'old_mastodon.embed.close':'Закрыть','old_mastodon.embed.title':'{broken'});
  assert.equal(t('old_mastodon.embed.close'),'Закрыть');
  assert.equal(t('old_mastodon.embed.title'),'Embed post');
  assert.equal(t('old_mastodon.loading'),'Loading…');
  assert.equal(t('old_mastodon.not_a_key'),'old_mastodon.not_a_key');
  setAdapterLocale('ru',{'old_mastodon.rate_limited':'Повторите через {seconds, plural, one {# секунду} few {# секунды} many {# секунд} other {# секунды}}.'});
  for(const [seconds,phrase] of [[1,'1 секунду'],[2,'2 секунды'],[5,'5 секунд'],[21,'21 секунду']]) {
    assert.ok(t('old_mastodon.rate_limited',{seconds}).includes(`через ${phrase}.`));
  }
  setAdapterLocale('en',{});
});

test('labels inserted into post HTML are escaped',()=>{
  assert.equal(escapeHtml('<b>"x" & y</b>'),'&lt;b&gt;&quot;x&quot; &amp; y&lt;/b&gt;');
});
