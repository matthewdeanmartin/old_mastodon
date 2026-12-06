// Port-owned interface labels. These keys are additive: they all start with
// "old_mastodon." and never replace an upstream Mastodon catalog entry.
// Translations are loaded with the selected upstream locale pack; any missing
// key falls back to English individually.
import * as messageFormatModule from 'intl-messageformat';
import english from './messages/en.json' with {type:'json'};

// Each version bundles its own intl-messageformat: v2 (Old Mastodon v3 and v4,
// CommonJS whose export is the class), v10 (4.7, CommonJS with a named export)
// or v11 (5.0, ESM).
const namespaceDefault=messageFormatModule.default;
const IntlMessageFormat=messageFormatModule.IntlMessageFormat
  || namespaceDefault?.IntlMessageFormat
  || (typeof namespaceDefault==='function' ? namespaceDefault : namespaceDefault?.default);

let locale='en';
let translated={};
const cache=new Map();

export {english as adapterEnglish};

export function setAdapterLocale(code,messages) {
  locale=code;
  translated=messages && typeof messages==='object' ? messages : {};
  cache.clear();
}

function format(message,code,values) {
  const key=code+'\u0000'+message;
  let formatter=cache.get(key);
  if(!formatter) {formatter=new IntlMessageFormat(message,code);cache.set(key,formatter);}
  return formatter.format(values);
}

export function t(id,values) {
  const message=translated[id];
  if(typeof message==='string' && message.trim()) {
    try {return format(message,locale,values);} catch { /* Fall back to English. */ }
  }
  const fallback=english[id];
  if(typeof fallback!=='string') return id;
  return format(fallback,'en',values);
}

export function escapeHtml(text) {
  return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
}
