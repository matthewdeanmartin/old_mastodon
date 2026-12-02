import {addLocaleData} from 'react-intl';
import englishData from 'react-intl/locale-data/en';
import englishMessages from './frontend/mastodon/locales/en.json';
import {setLocale} from './frontend/mastodon/locales';
import catalogs from 'old-mastodon:locales';
import {adapterEnglish,setAdapterLocale} from '../adapter-i18n/intl.mjs';
export {catalogs};
export let locale='en',messages={...englishMessages,...adapterEnglish},languageError=false;
const preferenceKey='old-mastodon:v4:locale';

export function matchLocale(preference) {
  if(typeof preference!=='string') return null;
  const code=preference.replace(/_/g,'-').toLowerCase();
  const exact=value=>catalogs.find(item=>item.code.toLowerCase()===value)?.code;
  if(exact(code)) return exact(code);
  if(code==='nb' || code.startsWith('nb-')) return exact('no');
  if(code.startsWith('zh-')) {
    if(code.includes('-hk')) return exact('zh-hk');
    if(code.includes('-hant') || code.includes('-tw')) return exact('zh-tw');
    return exact('zh-cn');
  }
  // RFC-style lookup preserves supported script/region subtags before falling
  // back to the base language (for example sr-Latn-RS and pt-BR-u-nu-latn).
  for(let parent=code;parent.includes('-');) {
    parent=parent.slice(0,parent.lastIndexOf('-'));
    if(exact(parent)) return exact(parent);
  }
  const base=code.split('-')[0];
  if(exact(base)) return exact(base);
  if(base==='pt') return exact('pt-pt') || exact('pt-br');
  if(base==='zh') return exact('zh-cn');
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
  let localeData=englishData;
  if(locale!=='en') {
    try {
      const url=new URL('locales/'+locale+'.js',new URL('./',location.href));
      const pack=await import(url.href);
      localeData=pack.localeData;
      // Additive order: upstream English, upstream locale, repairs of malformed
      // historical strings, then the port's own labels (prefixed keys only).
      const usable=Object.fromEntries(Object.entries(pack.messages).filter(([,text])=>typeof text==='string' && text.trim()));
      messages={...englishMessages,...usable,...(pack.overrides || {}),...adapterEnglish,...(pack.adapterMessages || {})};
      setAdapterLocale(locale,pack.adapterMessages);
    } catch {locale='en';messages={...englishMessages,...adapterEnglish};languageError=true;setAdapterLocale('en',{});}
  }
  addLocaleData(localeData);
  setLocale({localeData,messages});
  const dir=catalogs.find(item=>item.code===locale)?.dir || 'ltr';
  document.documentElement.lang=locale;
  document.documentElement.dir=dir;
  document.body.classList.toggle('rtl',dir==='rtl');
}
