// Picks the display language the way Mastodon's server did for signed-out
// visitors: a saved choice first, then the browser's languages, then English.
// Mastodon 4.7 loads its own catalog from <html lang>, so this only sets that
// attribute; adapter labels are layered on top, never replacing upstream text.
import {setAdapterLocale} from '../adapter-i18n/intl.mjs';

const preferenceKey='old-mastodon:v4.7:locale';
const upstreamCatalogs=import.meta.glob('./app/javascript/mastodon/locales/*.json');
const adapterCatalogs=import.meta.glob('../adapter-i18n/messages/*.json');
const RTL_SCRIPTS=['Arab','Hebr','Thaa','Nkoo','Adlm','Syrc'];

const codeOf=path=>path.slice(path.lastIndexOf('/')+1,-5);
const displayName=code=>{try {return new Intl.DisplayNames([code],{type:'language'}).of(code) || code;} catch {return code;}};
const direction=code=>{try {return RTL_SCRIPTS.includes(new Intl.Locale(code).maximize().script) ? 'rtl' : 'ltr';} catch {return 'ltr';}};

export const catalogs=Object.keys(upstreamCatalogs).map(codeOf)
  .filter(code=>code!=='defaultMessages' && !code.startsWith('whitelist_'))
  .sort()
  .map(code=>({code,label:displayName(code),dir:direction(code)}));
export let locale='en',languageError=false;

export function matchLocale(preference) {
  if(typeof preference!=='string' || !preference) return null;
  const code=preference.replace(/_/g,'-').toLowerCase();
  const exact=value=>catalogs.find(item=>item.code.toLowerCase()===value)?.code;
  if(exact(code)) return exact(code);
  if(code==='nb' || code.startsWith('nb-')) return exact('no') || exact('nb');
  if(code.startsWith('zh-')) {
    if(code.includes('-hk')) return exact('zh-hk');
    if(code.includes('-hant') || code.includes('-tw')) return exact('zh-tw');
    return exact('zh-cn');
  }
  for(let parent=code;parent.includes('-');) {
    parent=parent.slice(0,parent.lastIndexOf('-'));
    if(exact(parent)) return exact(parent);
  }
  const base=code.split('-')[0];
  if(exact(base)) return exact(base);
  if(base==='pt') return exact('pt-pt') || exact('pt-br');
  return null;
}
export function resolveLocale(preferences) {
  for(const preference of preferences) {const match=matchLocale(preference);if(match) return match;}
  return 'en';
}
export function languagePreference() {
  try {return localStorage.getItem(preferenceKey) || '';} catch {return '';}
}
// Language picked on the landing page; applies to every version.
function sitePreference() {
  try {return localStorage.getItem('old-mastodon:locale') || '';} catch {return '';}
}
export function chooseLanguage(value) {
  if(value) localStorage.setItem(preferenceKey,value);else localStorage.removeItem(preferenceKey);
  location.reload();
}
export async function initializeLocale() {
  // This version's own choice, then the landing page's, then the browser's.
  locale=resolveLocale([languagePreference(),sitePreference(),...(navigator.languages || [navigator.language])]);
  const loader=adapterCatalogs[`../adapter-i18n/messages/${locale}.json`];
  try {setAdapterLocale(locale,loader ? (await loader()).default : {});}
  catch {setAdapterLocale(locale,{});languageError=true;}
  const dir=catalogs.find(item=>item.code===locale)?.dir || 'ltr';
  document.documentElement.lang=locale;
  document.documentElement.dir=dir;
  document.documentElement.classList.toggle('rtl',dir==='rtl');
}
