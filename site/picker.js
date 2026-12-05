// Page text comes from its URL. Only an explicit choice changes the apps' preference.
const select = document.querySelector('#site-language');
const codes = [...select.options].map(option => option.value).filter(Boolean);
const SHARED_KEY = 'old-mastodon:locale';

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
  if (base === 'tl') return exact('fil');
  if (base === 'pt') return exact('pt-pt') || exact('pt-br');
  return exact(base) || codes.find(item => item.toLowerCase().split('-')[0] === base) || null;
}

const language = document.documentElement.lang;
const menu = document.querySelector('.language-links');
const links = new Map([...menu.querySelectorAll('a[hreflang]')].map(link => [link.hreflang, link]));
const url = new URL(location.href);
const requested = matchLanguage(url.searchParams.get('lang'));
const browserLanguage = (navigator.languages || [navigator.language]).map(matchLanguage).find(Boolean) || 'en';

function visit(code, replace = false) {
  const next = new URL(links.get(code).href);
  const params = new URLSearchParams(url.search);
  params.delete('lang');
  next.search = params.toString();
  next.hash = url.hash;
  if (replace) location.replace(next.href);
  else location.assign(next.href);
}

if (requested) visit(requested, true);
let saved;
try { saved = matchLanguage(localStorage.getItem(SHARED_KEY)); } catch { /* Storage is optional. */ }
const preferred = saved || browserLanguage;
if (preferred !== language) {
  const suggestion = document.querySelector('#preferred-language');
  const link = links.get(preferred);
  suggestion.href = link.href;
  suggestion.lang = preferred;
  suggestion.textContent = link.textContent;
  suggestion.hidden = false;
}
select.value = language;
document.querySelector('#picker-language-control').hidden = false;
select.addEventListener('change', () => {
  try {
    if (select.value) localStorage.setItem(SHARED_KEY, select.value);
    else localStorage.removeItem(SHARED_KEY);
  } catch { /* The URL still records the page language. */ }
  visit(select.value || browserLanguage);
});

// Show a version's screenshot while its card is pointed at or focused. On wide
// screens with a mouse it floats beside the card's row, on whichever side has
// more room. The reader can move the pointer onto the screenshot to inspect it.
// Small and touch screens show a thumbnail inside each card instead.
const preview = document.querySelector('.preview');
const previewImage = document.querySelector('#preview-image');
const previewCaption = document.querySelector('#preview-caption');
const floating = matchMedia('(hover:hover) and (min-width:701px)');
const place = card => {
  const row = card.getBoundingClientRect();
  const gap = 12, chrome = 64; // Space for the panel's padding and caption.
  const above = row.top, below = innerHeight - row.bottom;
  preview.dataset.side = below >= above ? 'below' : 'above';
  if (below >= above) {
    preview.style.top = `${row.bottom + gap}px`;
    preview.style.bottom = 'auto';
  } else {
    preview.style.top = 'auto';
    preview.style.bottom = `${innerHeight - row.top + gap}px`;
  }
  preview.style.setProperty('--preview-max', `${Math.max(160, Math.max(above, below) - gap * 2 - chrome)}px`);
};
const showPreview = card => {
  const version = card.dataset.preview;
  previewImage.src = card.querySelector('.thumb').src;
  previewImage.alt = previewCaption.dataset.template.replace('{version}', `Old Mastodon ${version}`);
  previewImage.hidden = false;
  previewCaption.textContent = previewImage.alt;
  if (floating.matches) { place(card); preview.classList.add('open'); }
};
const hidePreview = () => preview.classList.remove('open');
for (const card of document.querySelectorAll('.card[data-preview]')) {
  card.addEventListener('mouseenter', () => showPreview(card));
  card.addEventListener('focusin', () => showPreview(card));
  card.addEventListener('focusout', hidePreview);
}
const cards = document.querySelector('.versions');
cards.addEventListener('mouseleave', event => {
  if (!preview.contains(event.relatedTarget)) hidePreview();
});
preview.addEventListener('mouseleave', event => {
  if (!cards.contains(event.relatedTarget)) hidePreview();
});
addEventListener('scroll', () => {
  if (!preview.classList.contains('open')) return;
  // Tabbing or following the skip link can scroll just after focusin.
  const card = document.activeElement.closest('.card[data-preview]');
  const bounds = card?.getBoundingClientRect();
  if (bounds && bounds.bottom > 0 && bounds.top < innerHeight) showPreview(card);
  else hidePreview();
}, { passive: true });
addEventListener('keydown', event => { if (event.key === 'Escape') hidePreview(); });
