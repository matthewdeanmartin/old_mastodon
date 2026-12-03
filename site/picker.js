// Landing page language: the same rules as the apps. A ?lang= link wins, then a
// saved choice, then the browser's languages in order, then English. The list holds
// every language with a file in site/messages/ (built into this script), and
// untranslated text stays English. A choice made here is also what the apps use
// unless the visitor picks a language inside a version.
import codes from 'old-mastodon:site-languages';

const SHARED_KEY = 'old-mastodon:locale';
const RTL_SCRIPTS = ['Arab', 'Hebr', 'Thaa', 'Nkoo', 'Adlm', 'Syrc'];
const english = await import('./messages/en.json').then(module => module.default);

function matchLanguage(preference) {
  if (typeof preference !== 'string' || !preference) return null;
  const code = preference.replace(/_/g, '-').toLowerCase();
  const exact = value => codes.find(item => item.toLowerCase() === value);
  if (exact(code)) return exact(code);
  if (code.startsWith('zh-')) {
    if (code.includes('-hk')) return exact('zh-hk');
    if (code.includes('-hant') || code.includes('-tw')) return exact('zh-tw');
    return exact('zh-cn');
  }
  for (let parent = code; parent.includes('-');) {
    parent = parent.slice(0, parent.lastIndexOf('-'));
    if (exact(parent)) return exact(parent);
  }
  const base = code.split('-')[0];
  if (base === 'pt') return exact('pt-pt') || exact('pt-br');
  return exact(base) || codes.find(item => item.toLowerCase().split('-')[0] === base) || null;
}

function savedLanguage() {
  try { return localStorage.getItem(SHARED_KEY) || ''; } catch { return ''; }
}

const requested = new URLSearchParams(location.search).get('lang');
const language = [requested, savedLanguage(), ...(navigator.languages || [navigator.language])]
  .map(matchLanguage).find(Boolean) || 'en';

const nativeName = code => {
  try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) || code; } catch { return code; }
};
const direction = code => {
  try { return RTL_SCRIPTS.includes(new Intl.Locale(code).maximize().script) ? 'rtl' : 'ltr'; } catch { return 'ltr'; }
};

let messages = english;
if (language !== 'en') {
  try { messages = { ...english, ...(await import(`./messages/${language}.json`)).default }; } catch { /* English */ }
}
const text = key => messages[key] ?? english[key];

document.documentElement.lang = language;
document.documentElement.dir = direction(language);
for (const element of document.querySelectorAll('[data-i18n]')) element.textContent = text(element.dataset.i18n);
for (const element of document.querySelectorAll('[data-i18n-label]')) element.setAttribute('aria-label', text(element.dataset.i18nLabel));
document.querySelector('meta[name="description"]').content = text('description');

// The dropdown: browser default first, then every language by its own name.
const select = document.querySelector('#site-language');
const saved = savedLanguage();
select.replaceChildren(
  new Option(text('browser_language'), ''),
  ...codes.slice().sort((a, b) => nativeName(a).localeCompare(nativeName(b)))
    .map(code => Object.assign(new Option(nativeName(code), code), { lang: code })),
);
select.value = matchLanguage(saved) || '';
select.addEventListener('change', () => {
  try {
    if (select.value) localStorage.setItem(SHARED_KEY, select.value);
    else localStorage.removeItem(SHARED_KEY);
  } catch { /* Private browsing: the choice lasts for this page only. */ }
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  location.assign(url.href);
});

// Show a version's screenshot under the cards while it is pointed at or focused.
const previewImage = document.querySelector('#preview-image');
const previewCaption = document.querySelector('#preview-caption');
const showPreview = version => {
  previewImage.src = `./previews/${version}.jpg`;
  previewImage.alt = text('preview_caption').replace('{version}', `Old Mastodon ${version}`);
  previewImage.hidden = false;
  previewCaption.textContent = previewImage.alt;
};
// Start with the classic look rather than an empty frame.
if (matchMedia('(hover:hover) and (min-width:701px)').matches) showPreview('v1');
for (const card of document.querySelectorAll('.card[data-preview]')) {
  card.addEventListener('mouseenter', () => showPreview(card.dataset.preview));
  card.addEventListener('focus', () => showPreview(card.dataset.preview));
}
