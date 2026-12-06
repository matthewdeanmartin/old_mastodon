import {build} from 'esbuild';
import {existsSync,readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {translationBackports} from './translation-campaign.mjs';
const require=createRequire(import.meta.url);
const frameworkRequire=createRequire(require.resolve('react-intl/package.json'));
const MessageFormat=frameworkRequire('intl-messageformat');
const MessageParser=frameworkRequire('intl-messageformat-parser');
const ADAPTER_MESSAGES='apps/adapter-i18n/messages';
const ADAPTER_PREFIX='old_mastodon.';
// v4.7 and v5 mirror upstream's app/javascript layout (their own Yarn
// workspaces); v3 and v4 use frontend/. v4.3 is retired but its pinned
// catalogs stay in upstream/ as a translation donor (sources.json).
export const frontendRoot=version=>version==='v4.3' ? 'upstream/v4.3/app/javascript'
  : ['v4.7','v5'].includes(version) ? `apps/${version}/app/javascript` : `apps/${version}/frontend`;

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
  const root=resolve(`${frontendRoot(version)}/mastodon/locales`);
  return readdirSync(root).filter(name=>name.endsWith('.json') && name!=='defaultMessages.json' && !name.startsWith('whitelist_')).sort()
    .map(name=>describeLocale(root,name.slice(0,-5)));
}

function describeLocale(root,code) {
  const base=code.split('-')[0];
  const candidates=[resolve(`node_modules/react-intl/locale-data/${base}.js`),`${root}/locale-data/${base}.js`,resolve('node_modules/react-intl/locale-data/en.js')];
  const data=candidates.find(existsSync);
  const missingPlural=!readFileSync(data,'utf8').includes('pluralRuleFunction');
  let label=code,dir='ltr';
  try {label=new Intl.DisplayNames([code],{type:'language'}).of(code);} catch {}
  try {if(['Arab','Hebr','Thaa','Nkoo','Adlm','Syrc'].includes(new Intl.Locale(code).maximize().script)) dir='rtl';} catch {}
  return {code,label,dir,data,missingPlural,messages:`${root}/${code}.json`,formattingFallback:missingPlural || (data===candidates[2] && base!=='en')};
}

// ICU argument names used anywhere in a message, including inside plural/select
// branches. Translations and overrides must use exactly the same set as English.
export function messageArguments(message) {
  const ids=new Set();
  const walk=pattern=>{
    for(const element of pattern.elements || []) {
      if(element.type!=='argumentElement') continue;
      ids.add(element.id);
      for(const option of element.format?.options || []) walk(option.value);
    }
  };
  walk(MessageParser.parse(message));
  return [...ids].sort();
}

function formatterError(message) {
  try {new MessageFormat(message,'en');return null;}
  catch(error) {return error.message || 'does not parse';}
}

function sameArguments(message,reference) {
  return JSON.stringify(messageArguments(message))===JSON.stringify(messageArguments(reference));
}

function readJson(path) {
  try {return JSON.parse(readFileSync(path,'utf8'));}
  catch(error) {throw new Error(`${path}: ${error.message}`);}
}

// Port-owned labels are additive. They may never shadow an upstream key, and
// a translation may only fill keys that English defines, with the same ICU
// arguments. Returns a list of problems; an empty list means valid.
export function validateAdapterCatalogs({english,translations,upstreamKeys,codes}) {
  const errors=[];
  for(const [key,value] of Object.entries(english)) {
    if(!key.startsWith(ADAPTER_PREFIX)) errors.push(`en: ${key} must start with ${ADAPTER_PREFIX}`);
    if(upstreamKeys.has(key)) errors.push(`en: ${key} replaces an upstream Mastodon message`);
    if(typeof value!=='string' || !value.trim()) {errors.push(`en: ${key} is empty`);continue;}
    const problem=formatterError(value);
    if(problem) errors.push(`en: ${key} does not parse: ${problem}`);
  }
  for(const [code,messages] of Object.entries(translations)) {
    if(!codes.has(code)) errors.push(`${code}: not an upstream catalog code in any version`);
    if(!messages || typeof messages!=='object' || Array.isArray(messages)) {errors.push(`${code}: must be a JSON object`);continue;}
    for(const [key,value] of Object.entries(messages)) {
      if(!(key in english)) {errors.push(`${code}: ${key} is not an English adapter key`);continue;}
      if(typeof value!=='string' || !value.trim()) {errors.push(`${code}: ${key} is empty`);continue;}
      const problem=formatterError(value);
      if(problem) {errors.push(`${code}: ${key} does not parse: ${problem}`);continue;}
      if(!sameArguments(value,english[key])) errors.push(`${code}: ${key} uses arguments [${messageArguments(value)}] but English uses [${messageArguments(english[key])}]`);
    }
  }
  return errors;
}

// Repairs of malformed historical strings. Each must name an existing upstream
// key, keep its ICU arguments, and say why it exists.
export function validateOverrides({code,overrides,upstreamEnglish}) {
  const errors=[];
  for(const [key,entry] of Object.entries(overrides)) {
    if(!(key in upstreamEnglish)) {errors.push(`${code}: ${key} is not an upstream message`);continue;}
    if(!entry || typeof entry.message!=='string' || !entry.message.trim()) {errors.push(`${code}: ${key} has no message`);continue;}
    if(Object.hasOwn(entry,'source') && entry.source!==upstreamEnglish[key]) errors.push(`${code}: ${key} English source changed`);
    if(typeof entry.reason!=='string' || !entry.reason.trim()) errors.push(`${code}: ${key} has no reason`);
    const problem=formatterError(entry.message);
    if(problem) {errors.push(`${code}: ${key} does not parse: ${problem}`);continue;}
    if(!sameArguments(entry.message,upstreamEnglish[key])) errors.push(`${code}: ${key} changes the upstream ICU arguments`);
  }
  return errors;
}

function upstreamEnglish(version) {
  return readJson(resolve(`${frontendRoot(version)}/mastodon/locales/en.json`));
}

export function loadAdapterCatalogs(versions) {
  const english=readJson(`${ADAPTER_MESSAGES}/en.json`);
  const translations={};
  for(const name of readdirSync(ADAPTER_MESSAGES).filter(name=>name.endsWith('.json') && name!=='en.json').sort()) {
    translations[name.slice(0,-5)]=readJson(`${ADAPTER_MESSAGES}/${name}`);
  }
  // v0 (2016) was English only and has no catalogs of its own.
  const withCatalogs=versions.filter(version=>existsSync(resolve(`${frontendRoot(version)}/mastodon/locales`)));
  const upstreamKeys=new Set(withCatalogs.flatMap(version=>Object.keys(upstreamEnglish(version))));
  const codes=new Set(withCatalogs.flatMap(version=>localeInventory(version).map(item=>item.code)));
  const errors=validateAdapterCatalogs({english,translations,upstreamKeys,codes});
  if(errors.length) throw new Error('Invalid adapter catalogs:\n'+errors.join('\n'));
  return {english,translations};
}

export function loadOverrides(version,inventory=localeInventory(version)) {
  const root=`apps/${version}/locale-overrides`;
  if(!existsSync(root)) return {};
  const codes=new Set(inventory.map(item=>item.code));
  const english=upstreamEnglish(version);
  const result={},errors=[];
  for(const name of readdirSync(root).filter(name=>name.endsWith('.json')).sort()) {
    const code=name.slice(0,-5);
    if(!codes.has(code)) {errors.push(`${code}: ${version} has no upstream catalog for this code`);continue;}
    const overrides=readJson(`${root}/${name}`);
    errors.push(...validateOverrides({code,overrides,upstreamEnglish:english}));
    result[code]=Object.fromEntries(Object.entries(overrides).map(([key,entry])=>[key,entry?.message]));
  }
  if(errors.length) throw new Error(`Invalid ${version} locale overrides:\n`+errors.join('\n'));
  return result;
}

function backportedCatalogs(version,historical) {
  // Donors in release order, including the retired v4.3 catalogs.
  const versions=['v3','v4','v4.3','v4.7','v5'];
  const english=upstreamEnglish(version);
  const missingCodes=localeInventory('v5').map(item=>item.code).filter(code=>!historical.has(code));
  const catalogs=new Map(missingCodes.map(code=>[code,{}]));
  // Prefer the closest release's wording. A shared ID is only reusable if
  // its English source is identical and the translation fits the old formatter.
  for(const donor of versions.slice(versions.indexOf(version)+1)) {
    const donorEnglish=upstreamEnglish(donor);
    const shared=Object.fromEntries(Object.entries(english).filter(([key,text])=>donorEnglish[key]===text));
    const root=resolve(frontendRoot(donor),'mastodon/locales');
    for(const [code,messages] of catalogs) {
      const path=`${root}/${code}.json`;
      if(!existsSync(path)) continue;
      for(const [key,text] of Object.entries(readCatalog(path).messages)) {
        if(shared[key] && !messages[key] && text!==shared[key] && sameArguments(text,shared[key])) messages[key]=text;
      }
    }
  }
  for(const [code,messages] of catalogs) {
    if(!Object.keys(messages).length) {catalogs.delete(code);continue;}
    // Keep the older base-language translation for keys a regional catalog
    // doesn't cover. Other uncovered keys use the normal English fallback.
    const base=code.split('-')[0];
    catalogs.set(code,{...historical.get(base)?.messages,...messages});
  }
  return catalogs;
}

export async function buildLocales(version,out,adapter=loadAdapterCatalogs([version]),campaign) {
  const inventory=localeInventory(version);
  const prepared=new Map(inventory.map(item=>[item.code,readCatalog(item.messages)]));
  if(prepared.get('en').invalid.length || prepared.get('en').empty.length) throw new Error('Invalid English fallback catalog: '+version);
  const root=resolve(frontendRoot(version),'mastodon/locales');
  for(const [code,messages] of backportedCatalogs(version,prepared)) {
    inventory.push({...describeLocale(root,code),backported:true});
    prepared.set(code,{messages,invalid:[],empty:[]});
  }
  inventory.sort((a,b)=>a.code.localeCompare(b.code,'en'));
  const overrides=loadOverrides(version,inventory);
  const english=prepared.get('en').messages;
  const approved=new Map(inventory.map(({code})=>{
    const additions=campaign && translationBackports(campaign,english,code,prepared.get(code).messages,
      (text,source)=>campaign.compatible(text,source) && !formatterError(text) && sameArguments(text,source));
    return [code,{...additions,...overrides[code]}];
  }));
  const adapterFor=({code,backported})=>adapter.translations[code] || (backported && adapter.translations[code.split('-')[0]]) || {};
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
        // Upstream messages stay exactly as validated. Overrides and adapter
        // labels travel separately and are merged after them at runtime.
        const extra=`const overrides=${JSON.stringify(approved.get(item.code))}; const adapterMessages=${JSON.stringify(adapterFor(item))};`;
        return {contents:`const messages=${JSON.stringify(prepared.get(item.code).messages)}; ${extra} ${data} export {messages,overrides,adapterMessages,localeData};`,resolveDir:process.cwd()};
      });
    },
  }]});
  const catalogs=inventory.map(({code,label,dir,formattingFallback,backported})=>({code,label,dir,formattingFallback,backported}));
  writeFileSync(`${out}/locales/manifest.json`,JSON.stringify(catalogs,null,2)+'\n');
  writeFileSync(`${out}/locales/validation.json`,JSON.stringify(Object.fromEntries(inventory.map(item=>{
    const {code}=item;
    const {invalid,empty}=prepared.get(code);
    return [code,{invalid,empty,overridden:Object.keys(approved.get(code)).sort(),adapterTranslated:Object.keys(adapterFor(item)).length}];
  })),null,2)+'\n');
  return {name:'historical-locale-inventory',setup(builder) {
    builder.onResolve({filter:/^old-mastodon:locales$/},()=>({path:version,namespace:'locale-inventory'}));
    builder.onLoad({filter:/.*/,namespace:'locale-inventory'},()=>({contents:`export default ${JSON.stringify(catalogs)};`}));
  }};
}
