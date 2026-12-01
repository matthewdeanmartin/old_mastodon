import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {localeInventory,readCatalog} from '../../scripts/locales.mjs';

const require=createRequire(import.meta.url);
const expected={v1:31,v2:56,v3:85,v4:88};
for(const version of Object.keys(expected)) {
  const inventory=localeInventory(version);
  const bundled=await build({entryPoints:[`apps/${version}/locale.js`],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{
    name:'inventory',setup(builder) {
      builder.onResolve({filter:/^old-mastodon:locales$/},()=>({path:'inventory',namespace:'inventory'}));
      builder.onLoad({filter:/.*/,namespace:'inventory'},()=>({contents:`export default ${JSON.stringify(inventory)};`}));
    },
  }]});
  const module={exports:{}};
  new Function('module','exports','require',bundled.outputFiles[0].text)(module,module.exports,require);
  const {resolveLocale}=module.exports;
  test(`${version} language negotiation respects priority, regions and fallback`,()=>{
    assert.equal(resolveLocale(['en','ru-RU']),'en');
    assert.equal(resolveLocale(['ru-RU','en']),'ru');
    assert.equal(resolveLocale(['not-supported','fr-CA','en']),'fr');
    assert.equal(resolveLocale(['not-supported']),'en');
    assert.equal(resolveLocale(['zh-Hant-HK']),'zh-HK');
    assert.equal(resolveLocale(['zh-Hant']),'zh-TW');
    assert.equal(resolveLocale(['zh-Hans-CN']),'zh-CN');
    assert.equal(resolveLocale(['nb-NO']),'no');
    assert.equal(resolveLocale(['pt-BR-u-nu-latn']),'pt-BR');
    if(version!=='v1') assert.equal(resolveLocale(['sr-Latn-RS']),'sr-Latn');
    assert.equal(resolveLocale(['pt']),['v1','v2'].includes(version)?'pt':'pt-PT');
  });
  test(`${version} every historical catalog builds a usable locale pack`,async()=>{
    assert.equal(inventory.length,expected[version]);
    const report=JSON.parse(readFileSync(`dist/${version}/locales/validation.json`,'utf8'));
    for(const item of inventory) {
      const source=readFileSync(`dist/${version}/locales/${item.code}.js`,'utf8');
      const pack=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
      const validated=readCatalog(item.messages);
      assert.deepEqual(pack.messages,validated.messages,item.code);
      assert.deepEqual(report[item.code].invalid,validated.invalid,item.code+' invalid-string report');
      assert.ok(pack.localeData.length,item.code+' formatting data');
      assert.ok(pack.localeData.some(data=>typeof data.pluralRuleFunction==='function'),item.code+' base plural function');
      require('react-intl').addLocaleData(pack.localeData);
      const MessageFormat=require('intl-messageformat');
      const formatted=new MessageFormat('{count, plural, one {one} other {other}}',item.code).format({count:2});
      assert.ok(['one','other'].includes(formatted),item.code+' inherited formatting data');
      if(item.code==='ru') {
        const plural=pack.localeData.find(data=>data.locale==='ru').pluralRuleFunction;
        assert.deepEqual([1,2,5,21].map(n=>plural(n,false)),['one','few','many','one']);
      }
    }
    assert.equal(inventory.find(item=>item.code==='ar').dir,'rtl');
    assert.equal(inventory.find(item=>item.code==='ru').dir,'ltr');
  });
}
