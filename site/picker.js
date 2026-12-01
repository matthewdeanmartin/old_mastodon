import russian from './ru.json';

// Follows the browser language unless ?lang= is given. Any text without a
// translation stays in English.
const requested = new URLSearchParams(location.search).get('lang');
const supported = new Set(['en', 'ru']);
const browserLanguage = (navigator.languages || [navigator.language])
  .map(code => code.toLowerCase().split('-')[0])
  .find(code => supported.has(code));
const language = supported.has(requested) ? requested : browserLanguage || 'en';

document.querySelector('.picker-languages [aria-current]').removeAttribute('aria-current');
document.querySelector(`.picker-languages [hreflang="${language}"]`).setAttribute('aria-current', 'page');

if (language === 'ru') {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = russian[element.dataset.i18n] ?? element.textContent;
  }
  for (const element of document.querySelectorAll('[data-i18n-label]')) {
    const label = russian[element.dataset.i18nLabel];
    if (label) element.setAttribute('aria-label', label);
  }
  if (russian.description) document.querySelector('meta[name="description"]').content = russian.description;
}
