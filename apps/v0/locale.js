// v0 (2016) was English only. Only this site's own labels follow the visitor's
// language: the landing page's choice, then the browser, then English.
import { setAdapterLocale } from '../adapter-i18n/intl.mjs';

const CODES = ['ar', 'bn', 'de', 'es', 'es-AR', 'es-MX', 'fa', 'fr', 'hi', 'id', 'ja', 'ko', 'mr', 'pa', 'pt-BR', 'pt-PT', 'ru', 'ta', 'te', 'th', 'tr', 'ur', 'vi', 'zh-CN', 'zh-HK', 'zh-TW'];

function match(preference) {
  if (!preference) return null;
  const code = preference.toLowerCase();
  return CODES.find(item => item.toLowerCase() === code) || CODES.find(item => item.toLowerCase() === code.split('-')[0]) || null;
}

export async function initializeLocale() {
  let saved = '';
  try { saved = localStorage.getItem('old-mastodon:locale') || ''; } catch { /* Private mode. */ }
  const locale = [saved, ...(navigator.languages || [navigator.language])].map(match).find(Boolean);
  if (!locale) return;
  try { setAdapterLocale(locale, (await import(`../adapter-i18n/messages/${locale}.json`)).default); } catch { /* English. */ }
}
