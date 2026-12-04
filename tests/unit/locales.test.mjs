import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
import {localeInventory,readCatalog} from '../../scripts/locales.mjs';
import {catalog,catalogRoot,catalogTransform,loadTranslationCampaign,translationBackports} from '../../scripts/translation-campaign.mjs';

const require=createRequire(import.meta.url);
const expected={v1:31,v2:56,v3:85,v4:88};
test('v4.7 translations fill compatible historical gaps and preserve existing translations',()=>{
  const {compatible}=loadTranslationCampaign();
  const english={missing:'Hello {name}',existing:'Ready',changed:'Display',bad:'Open {where}',retired:'Back'};
  const campaign={
    english:{...english,changed:'View',retired:undefined},
    locales:new Map([['fr',{translated:{missing:'Bonjour {name}',existing:'Prêt',changed:'Voir',bad:'Ouvrir {site}',retired:'Retour'}}]]),
    compatible,
  };
  assert.deepEqual(translationBackports(campaign,english,'fr',{missing:'Hello {name}',existing:'Disponible'}),{missing:'Bonjour {name}'});
  assert.equal(compatible('<link>Bonjour {name}','<link>Hello {name}</link>'),false);
});

test('the v4.7 bundle overlays approved entries on the matching locale only',()=>{
  const campaign={locales:new Map([['fr',{approved:{hello:'Bonjour'}}]])};
  const transform=catalogTransform('v4.7',campaign);
  const upstream=JSON.stringify({hello:'Hello',bye:'Au revoir'});
  assert.deepEqual(JSON.parse(transform(catalogRoot('v4.7')+'/fr.json',upstream)),{hello:'Bonjour',bye:'Au revoir'});
  assert.equal(transform(catalogRoot('v5')+'/fr.json',upstream),undefined);
});

test('v4.3 applies explicit historical wording after the v4.7 backport',()=>{
  const english={'status.copy':catalog('v4.3','en')['status.copy']};
  assert.ok(english['status.copy']);
  const campaign={
    english,
    locales:new Map([['id',{translated:{'status.copy':'Salin tautan kiriman'}}]]),
    compatible:message=>typeof message==='string',
  };
  const override={'status.copy':'Salin tautan ke kiriman'};
  const transform=catalogTransform('v4.3',campaign,{id:override});
  const upstream=JSON.stringify({...english,'status.cancel':'Batal'});
  assert.deepEqual(JSON.parse(transform(catalogRoot('v4.3')+'/id.json',upstream)),{...override,'status.cancel':'Batal'});
});

for(const version of Object.keys(expected)) {
  const inventory=localeInventory(version);
  const manifest=JSON.parse(readFileSync(`dist/${version}/locales/manifest.json`,'utf8'));
  const bundled=await build({entryPoints:[`apps/${version}/locale.js`],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{
    name:'inventory',setup(builder) {
      builder.onResolve({filter:/^old-mastodon:locales$/},()=>({path:'inventory',namespace:'inventory'}));
      builder.onLoad({filter:/.*/,namespace:'inventory'},()=>({contents:`export default ${JSON.stringify(manifest)};`}));
    },
  }]});
  const module={exports:{}};
  new Function('module','exports','require',bundled.outputFiles[0].text)(module,module.exports,require);
  const {resolveLocale}=module.exports;
  test(`${version} language negotiation respects priority, regions and fallback`,()=>{
    assert.equal(resolveLocale(['en','ru-RU']),'en');
    assert.equal(resolveLocale(['ru-RU','en']),'ru');
    assert.equal(resolveLocale(['not-supported','fr-BE','en']),'fr');
    assert.equal(resolveLocale(['not-supported']),'en');
    assert.equal(resolveLocale(['zh-Hant-HK']),'zh-HK');
    assert.equal(resolveLocale(['zh-Hant']),'zh-TW');
    assert.equal(resolveLocale(['zh-Hans-CN']),'zh-CN');
    assert.equal(resolveLocale(['nb-NO']),'no');
    assert.equal(resolveLocale(['pt-BR-u-nu-latn']),'pt-BR');
    assert.equal(resolveLocale(['sr-Latn-RS']),'sr-Latn');
    assert.equal(resolveLocale(['fr-CA']),'fr-CA');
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
  test(`${version} serves backported locales with compatible translated messages`,async()=>{
    const english=readCatalog(inventory.find(item=>item.code==='en').messages).messages;
    const additions=manifest.filter(item=>item.backported);
    assert.ok(additions.some(item=>item.code==='an'));
    assert.ok(additions.every(item=>!inventory.some(original=>original.code===item.code)));
    for(const {code} of additions) {
      const source=readFileSync(`dist/${version}/locales/${code}.js`,'utf8');
      const {messages,adapterMessages}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
      assert.ok(Object.keys(messages).every(key=>key in english),code);
      assert.ok(Object.entries(messages).some(([key,text])=>text!==english[key]),code);
      if(code==='fr-CA') assert.deepEqual(adapterMessages,require('../../apps/adapter-i18n/messages/fr-CA.json'));
    }
  });
}
