import {build} from 'esbuild';
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const frameworkRequire=createRequire(require.resolve('react-intl/package.json'));
const MessageFormat=frameworkRequire('intl-messageformat');

export function readCatalog(path) {
  const messages={},invalid=[],empty=[];
  for(const [key,value] of Object.entries(JSON.parse(readFileSync(path,'utf8')))) {
    if(typeof value!=='string' || !value.trim()) {empty.push(key);continue;}
    try {new MessageFormat(value,'en');messages[key]=value;}
    catch {invalid.push(key);}
  }
  return {messages,invalid,empty};
}

// Match the pinned upstream generateLocalePacks.js: catalogs, then React Intl
// locale data, upstream custom data, and finally English formatting data.
export function localeInventory(version) {
  const root=resolve(`apps/${version}/frontend/mastodon/locales`);
  return readdirSync(root).filter(name=>name.endsWith('.json') && name!=='defaultMessages.json' && !name.startsWith('whitelist_')).sort().map(name=>{
    const code=name.slice(0,-5),base=code.split('-')[0];
    const candidates=[resolve(`node_modules/react-intl/locale-data/${base}.js`),`${root}/locale-data/${base}.js`,resolve('node_modules/react-intl/locale-data/en.js')];
    const data=candidates.find(existsSync);
    const missingPlural=!readFileSync(data,'utf8').includes('pluralRuleFunction');
    let label=code,dir='ltr';
    try {label=new Intl.DisplayNames([code],{type:'language'}).of(code);} catch {}
    try {if(['Arab','Hebr','Thaa','Nkoo','Adlm','Syrc'].includes(new Intl.Locale(code).maximize().script)) dir='rtl';} catch {}
    return {code,label,dir,data,missingPlural,messages:`${root}/${name}`,formattingFallback:missingPlural || (data===candidates[2] && base!=='en')};
  });
}

export async function buildLocales(version,out) {
  const inventory=localeInventory(version);
  const prepared=new Map(inventory.map(item=>[item.code,readCatalog(item.messages)]));
  if(prepared.get('en').invalid.length || prepared.get('en').empty.length) throw new Error('Invalid English fallback catalog: '+version);
  await build({entryPoints:Object.fromEntries(inventory.map(item=>[item.code,`catalog:${item.code}`])),outdir:`${out}/locales`,bundle:true,format:'esm',minify:true,plugins:[{
    name:'original-locale-packs',setup(builder) {
      builder.onResolve({filter:/^catalog:/},args=>({path:args.path.slice(8),namespace:'catalog'}));
      builder.onLoad({filter:/.*/,namespace:'catalog'},args=>{
        const item=inventory.find(item=>item.code===args.path);
        // The archived Sanskrit data has relative-time fields but no plural
        // function. Use explicit English formatting fallback, not an invented
        // translation/rule. Keep the original data file untouched.
        const data=item.missingPlural
          ? `import raw from ${JSON.stringify(item.data)}; import fallback from 'react-intl/locale-data/en'; const localeData=raw.map(item=>({...item,pluralRuleFunction:fallback.find(item=>item.locale==='en').pluralRuleFunction}));`
          : `import localeData from ${JSON.stringify(item.data)};`;
        return {contents:`const messages=${JSON.stringify(prepared.get(item.code).messages)}; ${data} export {messages,localeData};`,resolveDir:process.cwd()};
      });
    },
  }]});
  const catalogs=inventory.map(({code,label,dir,formattingFallback})=>({code,label,dir,formattingFallback}));
  writeFileSync(`${out}/locales/manifest.json`,JSON.stringify(catalogs,null,2)+'\n');
  writeFileSync(`${out}/locales/validation.json`,JSON.stringify(Object.fromEntries([...prepared].map(([code,{invalid,empty}])=>[code,{invalid,empty}])),null,2)+'\n');
  return {name:'historical-locale-inventory',setup(builder) {
    builder.onResolve({filter:/^old-mastodon:locales$/},()=>({path:version,namespace:'locale-inventory'}));
    builder.onLoad({filter:/.*/,namespace:'locale-inventory'},()=>({contents:`export default ${JSON.stringify(catalogs)};`}));
  }};
}
