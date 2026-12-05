// Client settings: the choices Old Mastodon keeps in this browser, for every
// version, in one place you can come back to (the sign-in screen offers some of
// them too). Your server's own settings stay on your server; this page links to
// them. Linked from the landing page; settings/?from=v4.7 also links back to v4.7.
import { setAdapterLocale, t } from '../../apps/adapter-i18n/intl.mjs';
import { LAYOUTS, chooseLayout, clearLayoutChoice, layoutChoice } from '../../apps/adapter-layout/layout.mjs';
import { setStaySignedIn, sharedSignIn, staySignedIn } from '../../apps/adapter-auth/signin.mjs';
import { hostedConfig, remoteStorageOptions } from '../../apps/hosted/hosted.mjs';
import { disablePush, pushSupported } from '../../apps/adapter-push/push.mjs';
import { WEB_SETTINGS, chooseWebSetting, versionRange, webSettingChoice } from '../../apps/adapter-settings/web-settings.mjs';
import { VERSIONS, MAX_FILE_BYTES, UnsupportedFormatVersion, collectPreferences, applyPreferences } from './preferences.mjs';

const CATALOGS = __OLD_MASTODON_ADAPTER_LANGUAGES__;
const RTL = ['ar', 'fa', 'ur'];
// Every interface language any version has (collected by scripts/build.mjs).
const LANGUAGES = typeof __OLD_MASTODON_LANGUAGES__ === 'undefined' ? [] : __OLD_MASTODON_LANGUAGES__;
const nativeName = code => {
  try { return new Intl.DisplayNames([code], { type: 'language' }).of(code) || code; } catch { return code; }
};
// What's chosen now: on the version you came from (its sign-in screen), else site-wide.
const chosenLanguage = version => { try { return (version && localStorage.getItem(`old-mastodon:${version}:locale`)) || localStorage.getItem('old-mastodon:locale') || ''; } catch { return ''; } };
// The site-wide choice wins over choices an older footer saved per version.
function chooseSiteLanguage(code) {
  try {
    if (code) localStorage.setItem('old-mastodon:locale', code);
    else localStorage.removeItem('old-mastodon:locale');
    for (const version of VERSIONS) localStorage.removeItem(`old-mastodon:${version}:locale`);
  } catch { /* Ignore. */ }
  location.reload();
}

// The same language as the version you came from (a choice made on its sign-in
// screen), else the site-wide choice, else the browser's.
function language(version) {
  for (const preference of [chosenLanguage(version), ...(navigator.languages || [navigator.language])]) {
    const code = String(preference || '').replace(/_/g, '-').toLowerCase();
    if (!code) continue;
    const exact = CATALOGS.find(item => item.toLowerCase() === code);
    if (exact) return exact;
    if (code.startsWith('zh-')) return code.includes('-hk') ? 'zh-HK' : (code.includes('-hant') || code.includes('-tw')) ? 'zh-TW' : 'zh-CN';
    const base = code.split('-')[0];
    if (base === 'pt') return 'pt-PT';
    const match = CATALOGS.find(item => item.toLowerCase().split('-')[0] === base);
    if (match) return match;
  }
  return 'en';
}

const element = (tag, attributes = {}, ...children) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (key === 'text') node.textContent = value;
    else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : value);
  }
  node.append(...children.filter(Boolean));
  return node;
};
const select = (label, value, options, onChange, descriptionId) => element('label', { class: 'setting' }, element('span', { text: label }),
  element('select', { 'aria-describedby': descriptionId, onchange: event => onChange(event.target.value) }, ...options.map(([optionValue, optionLabel]) => element('option', { value: optionValue, text: optionLabel, selected: optionValue === value }))));

async function notificationsOn() {
  try {
    const registration = await navigator.serviceWorker.getRegistration(new URL('../', location.href).pathname);
    return !!(await registration?.pushManager.getSubscription());
  } catch { return false; }
}

async function transferSection(main) {
  const label = (key, values) => t('old_mastodon.transfer.' + key, values);
  const button = (key, onclick) => element('button', { class: 'button', type: 'button', text: label(key), onclick });
  const fileStatus = element('p', { role: 'status' });
  const importedKey = 'old-mastodon:preferences-imported';
  try {
    if (sessionStorage.getItem(importedKey)) fileStatus.textContent = label('imported');
    sessionStorage.removeItem(importedKey);
  } catch { /* The file controls also work without session storage. */ }
  const file = element('input', { type: 'file', accept: '.json,application/json', onchange: async () => {
    try {
      const selected = file.files[0];
      if (!selected) return;
      if (selected.size > MAX_FILE_BYTES) throw new Error();
      applyPreferences(JSON.parse(await selected.text()), LANGUAGES);
      try { sessionStorage.setItem(importedKey, '1'); } catch { /* Optional confirmation after reload. */ }
      location.reload();
    } catch (error) { fileStatus.textContent = label(error instanceof UnsupportedFormatVersion ? 'newer_format' : 'invalid'); }
    finally { file.value = ''; }
  } });
  const exportButton = button('export', () => {
    try {
      const blob = new Blob([JSON.stringify(collectPreferences(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      element('a', { href: url, download: 'old-mastodon-preferences.json' }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      fileStatus.textContent = '';
    } catch { fileStatus.textContent = label('export_error'); }
  });
  const section = element('section', { class: 'transfer' },
    element('h2', { text: label('title') }), element('p', { text: label('scope') }),
    exportButton, element('label', { class: 'import-file' }, element('span', { text: label('import') }), file), fileStatus);
  main.append(section);
  const options = remoteStorageOptions();
  if (!options) return;
  const { remotePreferences } = await import('./remote-preferences.js');
  const status = element('p', { role: 'status', id: 'storage-status' });
  const address = element('input', { type: 'text', required: true, placeholder: 'you@5apps.com', autocapitalize: 'none', spellcheck: 'false',
    oninput: () => {
      if (address.hasAttribute('aria-invalid')) {
        address.removeAttribute('aria-invalid');
        address.removeAttribute('aria-describedby');
        status.textContent = '';
      }
    } });
  const identity = element('p');
  const form = element('form', { onsubmit: event => {
    event.preventDefault();
    const value = address.value.trim();
    if (!/^[^\s@/:?#]+@[^\s@/?#]+$/u.test(value)) {
      status.textContent = label('address');
      address.setAttribute('aria-invalid', 'true');
      address.setAttribute('aria-describedby', status.id);
      address.focus();
      return;
    }
    status.textContent = label('connecting');
    remote.connect(value);
  } }, element('label', {}, element('span', { text: label('address') }), address),
  element('button', { class: 'button', type: 'submit', text: label('connect') }));
  const controls = element('div', { class: 'transfer-actions', hidden: true },
    button('restore', () => remote.sync('restore')), button('save', () => remote.sync('save')),
    button('disconnect', () => remote.disconnect()));
  if (options.dropboxAppKey) form.append(button('dropbox', () => remote.connectDropbox()));
  section.append(element('h3', { text: 'remoteStorage' }), element('p', { text: label('sync_hint') }), form, identity, controls, status);
  const remote = remotePreferences({
    ...options, languages: LANGUAGES, status: key => { status.textContent = label(key); },
    restore: data => applyPreferences(data, LANGUAGES),
    connected(user) { form.hidden = true; controls.hidden = false; identity.textContent = label('connected', { user }); },
    disconnected() { form.hidden = false; controls.hidden = true; identity.textContent = ''; status.textContent = ''; },
  });
  main.addEventListener('change', event => {
    if (event.target.matches('select')) void remote.sync();
  });
  window.addEventListener('focus', () => remote.sync());
}

async function render() {
  const from = new URLSearchParams(location.search).get('from');
  const version = VERSIONS.includes(from) ? from : null;
  const code = language(version);
  if (code !== 'en') setAdapterLocale(code, (await import(`../../apps/adapter-i18n/messages/${code}.json`)).default);
  document.documentElement.lang = code;
  document.documentElement.dir = RTL.includes(code) ? 'rtl' : 'ltr';
  document.title = t('old_mastodon.settings.title');
  await hostedConfig();

  let tabSession = null;
  try { tabSession = version ? JSON.parse(sessionStorage.getItem(`old-mastodon:${version}:session`) || 'null') : null; } catch { /* Ignore. */ }
  const signedIn = tabSession?.token ? tabSession : sharedSignIn();
  const server = signedIn?.origin ? new URL(signedIn.origin).host : null;
  const appearance = window.oldMastodonAppearance;

  const main = document.querySelector('main');
  main.replaceChildren(...[
    element('nav', { class: 'settings-nav' },
      version && element('a', { href: `../${version}/`, text: t('old_mastodon.settings.back', { version }) }),
      element('a', { href: '../', text: t('old_mastodon.sign_in.choose_version') })),
    element('h1', { text: t('old_mastodon.settings.title') }),
    element('p', { class: 'intro', text: t('old_mastodon.settings.intro') }),

    // Interface language for every version: the same site-wide choice as the landing
    // page's picker (each version shows its closest catalog, else English).
    select(t('old_mastodon.language.label'), chosenLanguage(version), [['', t('old_mastodon.language.browser_preference')], ...LANGUAGES.map(code => [code, nativeName(code)]).sort((a, b) => a[1].localeCompare(b[1]))], chooseSiteLanguage),

    // Nothing chosen yet: each version uses its own default (dark for the old ones).
    appearance && select(t('old_mastodon.appearance.label'), appearance.chosen() || '', [['', t('old_mastodon.layout.original')], ...appearance.choices.map(choice => [choice, t(`old_mastodon.appearance.${choice}`)])], value => (value ? appearance.set(value) : appearance.clear())),

    element('div', { class: 'setting-group' },
      select(t('old_mastodon.layout.label'), layoutChoice() || '', [['', t('old_mastodon.layout.original')], ...LAYOUTS.map(layout => [layout, t(`old_mastodon.layout.${layout}`)])], value => (value ? chooseLayout(value) : clearLayoutChoice()), 'layout-hint'),
      element('p', { class: 'hint', id: 'layout-hint', text: t('old_mastodon.settings.layout_scope') })),

    // Mastodon's website-only settings (no API has them): the ones the version you
    // came from read, else all of them. Each takes effect when a version next loads.
    element('h2', { text: t('old_mastodon.web.title') }),
    element('p', { class: 'hint', text: t('old_mastodon.web.intro') }),
    ...WEB_SETTINGS.filter(setting => !version || setting.versions.includes(version)).map(setting => element('div', { class: 'setting-group' },
      select(t(`old_mastodon.web.${setting.id}`), webSettingChoice(setting.id), [['', t('old_mastodon.layout.original')], ...setting.options.map(option => [option, t(option === 'true' ? 'old_mastodon.web.on' : option === 'false' ? 'old_mastodon.web.off' : `old_mastodon.web.${setting.id}.${option}`)])], value => chooseWebSetting(setting.id, value), 'hint-' + setting.id),
      element('p', { class: 'hint', id: 'hint-' + setting.id, text: t('old_mastodon.web.used_by', { versions: versionRange(setting.versions) }) }))),

    element('h2', { text: t('old_mastodon.settings.signing_in') }),
    element('p', { text: server ? t('old_mastodon.settings.signed_in_to', { server }) : t('old_mastodon.settings.not_signed_in') }),
    element('label', { class: 'setting check' }, element('input', { type: 'checkbox', checked: staySignedIn(), onchange: event => setStaySignedIn(event.target.checked) }), element('span', { text: t('old_mastodon.sign_in.stay') })),

    pushSupported() && element('h2', { text: t('old_mastodon.settings.notifications') }),
    pushSupported() && element('div', { id: 'notifications' }),

    server && element('h2', { text: t('old_mastodon.settings.server_settings') }),
    server && element('p', {}, element('a', { href: `${signedIn.origin}/settings/preferences`, rel: 'noopener', title: t('old_mastodon.server_link.hint') }, `${t('old_mastodon.settings.server_settings')} ↗`)),
  ].filter(Boolean)); // Sections that don't apply are left out.
  transferSection(main).catch(() => main.append(element('p', { role: 'status', text: t('old_mastodon.transfer.remote_error') })));

  if (pushSupported()) {
    const box = document.getElementById('notifications');
    const show = async () => {
      if (await notificationsOn()) {
        box.replaceChildren(element('p', { text: t('old_mastodon.settings.notifications_on') }),
          element('button', { type: 'button', class: 'button', text: t('old_mastodon.settings.turn_off'), onclick: () => { disablePush(signedIn || {}); setTimeout(show, 500); } }));
      } else {
        box.replaceChildren(element('p', { text: t('old_mastodon.settings.notifications_off') }));
      }
    };
    await show();
  }
}

render();
