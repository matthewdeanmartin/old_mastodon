// Entry point for the Mastodon 4.3 interface on a static site. It replaces the
// page the Rails server would render: sign in with OAuth, build the initial
// state the server used to embed, then start Mastodon's own application.
import axios from 'axios';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';

import { t } from '../adapter-i18n/intl.mjs';
import { defaultServer } from '../hosted/hosted.mjs';
import { askForPush, enablePush, pushSupported } from '../adapter-push/push.mjs';
import { setStaySignedIn, staySignedIn } from '../adapter-auth/signin.mjs';
import LanguageSelect from './language-select';
import AppearanceSelect from './appearance-select';
import LayoutSelect from './layout-select';
import { webSettings } from '../adapter-settings/web-settings.mjs';
import { applyLinkedLayout, startLayout } from '../adapter-layout/layout.mjs';
import { initializeLocale, locale } from './locale';
import { startServerLinks } from './server-links';
import { json, signIn, restore, startGuest } from './session';
import { settingsKey } from './settings';

const VERSION = '4.3.23';
const mount = document.getElementById('mastodon');
const root = createRoot(mount);

function SignIn({ error: initialError = '' }) {
  const [instance, setInstance] = useState(defaultServer('mastodon.social'));
  const [busy, setBusy] = useState(false);
  const [push, setPush] = useState(false);
  const [error, setError] = useState(initialError);
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try {
      // Ask the browser now: it only allows the question during a click.
      const wanted = push && await askForPush();
      await signIn(instance, { push: wanted });
    }
    catch (failure) { setBusy(false); setError(failure.message); }
  };
  const browse = () => {
    try { startGuest(instance); location.reload(); }
    catch (failure) { setError(failure.message); }
  };
  return <main className="login"><h1>Old Mastodon v4.3</h1><p>{t('old_mastodon.sign_in.subtitle', { version: VERSION })}</p>
    <LanguageSelect /><AppearanceSelect /><LayoutSelect versionDefault="single" /><form onSubmit={submit}><label>{t('old_mastodon.sign_in.instance')}<input required value={instance} onChange={e => setInstance(e.target.value)} /></label><label className="old-mastodon-push"><input type="checkbox" defaultChecked={staySignedIn()} onChange={e => setStaySignedIn(e.target.checked)} /> {t('old_mastodon.sign_in.stay')}</label>{pushSupported() && <label className="old-mastodon-push"><input type="checkbox" checked={push} onChange={e => setPush(e.target.checked)} /> {t('old_mastodon.push.ask')}</label>}<button className="button" disabled={busy}>{t('old_mastodon.sign_in.submit')}</button> <button type="button" className="button button-secondary" onClick={browse}>{t('old_mastodon.sign_in.browse')}</button></form>
    {error && <p role="alert">{error}</p>}
    <p>{t('old_mastodon.sign_in.password_note')}</p><a href="../">{t('old_mastodon.sign_in.choose_version')}</a>
  </main>;
}

const showLogin = error => root.render(<SignIn error={error} />);

async function publicJson(origin, path) {
  try { return await json(origin, path); } catch { return null; }
}

// Languages offered for new posts, as [code, name, local name]. Servers return
// [{code, name}]; accept bare codes too and skip anything malformed.
function postingLanguages(list) {
  const entries = (Array.isArray(list) ? list : [])
    .map(item => typeof item === 'string' ? { code: item, name: item } : item)
    .filter(item => item && typeof item.code === 'string' && item.code)
    .map(item => [item.code, item.name || item.code, item.name || item.code]);
  return entries.length ? entries : [[locale, locale, locale]];
}

async function start(session) {
  const authorization = { headers: { Authorization: `Bearer ${session.token}` } };
  // Guests look around signed out: no account and no token.
  const account = session.guest ? null : await json(session.origin, '/api/v1/accounts/verify_credentials', authorization);
  if (account) sessionStorage.setItem('old-mastodon:v4.3:session', JSON.stringify({ ...session, accountId: account.id }));
  // Push notifications, if asked for on the sign-in screen (never blocks start-up).
  if (account) enablePush({ origin: session.origin, token: session.token, scope: session.scope, openUrl: location.origin + location.pathname + '#/notifications' });
  // The account's own preferences, as far as the REST API exposes them
  // (GET /api/v1/preferences). Errors and older servers keep the defaults.
  const preferences = account ? await json(session.origin, '/api/v1/preferences', authorization).catch(() => ({})) : {};
  const pref = (key, fallback, valid = value => value !== undefined && value !== null) => (valid(preferences?.[key]) ? preferences[key] : fallback);

  const [instance, serverLanguages] = await Promise.all([
    publicJson(session.origin, '/api/v2/instance'),
    publicJson(session.origin, '/api/v1/instance/languages'),
  ]);
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey()) || '{}'); } catch { /* Use Mastodon's defaults. */ }
  // Layout: the sign-in screen's choice, else this version's footer setting, else
  // its original default (single column).
  const layout = startLayout(settings, false);
  if (layout.changed) { try { localStorage.setItem(settingsKey(), JSON.stringify(settings)); } catch { /* This tab only. */ } }
  const advanced = layout.advanced;
  // Mastodon's website-only settings chosen in Client settings (no API has them).
  const web = webSettings('v4.3');
  const reduceMotion = web.reduce_motion ?? matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mastodon's own HTTP clients have no base URL; point them at the server.
  axios.defaults.baseURL = session.origin;

  const initialState = {
    meta: {
      access_token: session.token || undefined,
      advanced_layout: advanced,
      activity_api_enabled: true,
      auto_play_gif: pref('reading:autoplay:gifs', false),
      boost_modal: false,
      delete_modal: true,
      display_media: pref('reading:expand:media', 'default', value => ['default', 'show_all', 'hide_all'].includes(value)),
      domain: instance?.domain || new URL(session.origin).host,
      expand_spoilers: pref('reading:expand:spoilers', false),
      limited_federation_mode: false,
      locale,
      mascot: null,
      me: account?.id,
      profile_directory: true,
      registrations_open: !!instance?.registrations?.enabled,
      reduce_motion: reduceMotion,
      repository: 'matthewdeanmartin/old_mastodon',
      source_url: 'https://github.com/matthewdeanmartin/old_mastodon',
      search_enabled: true,
      trends_enabled: true,
      show_trends: true,
      single_user_mode: false,
      streaming_api_base_url: instance?.configuration?.urls?.streaming || session.origin.replace(/^http/, 'ws'),
      // Guests only see live timelines the server lets signed-out visitors read.
      timeline_preview: !!account || instance?.configuration?.timelines_access?.live_feeds?.local === 'public',
      title: instance?.title || new URL(session.origin).host,
      custom_app_icon: null,
      trends_as_landing_page: true,
      use_blurhash: true,
      use_pending_items: false,
      version: VERSION,
      sso_redirect: null,
      status_page_url: null,
      ...web,
    },
    accounts: account ? { [account.id]: account } : {},
    compose: {
      text: '',
      me: account?.id,
      default_privacy: pref('posting:default:visibility', account?.source?.privacy || 'public'),
      default_sensitive: pref('posting:default:sensitive', account?.source?.sensitive || false),
      default_language: pref('posting:default:language', account?.source?.language || locale),
    },
    media_attachments: {
      accept_content_types: instance?.configuration?.media_attachments?.supported_mime_types
        || ['image/jpeg', 'image/png', 'image/gif', 'image/heic', 'image/heif', 'image/webp', 'image/avif', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mpeg', 'audio/ogg', 'audio/wav', 'audio/flac', 'audio/mp4'],
    },
    languages: postingLanguages(serverLanguages),
    role: account?.role,
    settings,
  };
  // The server wrote the requested path for signed-in visitors; multi-column
  // mode only applies to "/", "/home", "/getting-started" and "/deck/...".
  if (account) {
    const initialPath = document.createElement('meta');
    initialPath.name = 'initialPath';
    initialPath.content = location.hash.slice(1).split('?')[0] || '/';
    document.head.appendChild(initialPath);
  }
  const element = document.createElement('script');
  element.type = 'application/json';
  element.id = 'initial-state';
  element.textContent = JSON.stringify(initialState);
  document.head.appendChild(element);
  document.body.classList.toggle('reduce-motion', reduceMotion);
  document.body.classList.toggle('no-reduce-motion', !reduceMotion);
  startServerLinks();

  // Same steps as Mastodon's application entry point, without the service
  // worker and push registration, which need the server's own domain.
  const { loadPolyfills } = await import('mastodon/polyfills');
  await loadPolyfills();
  const { loadLocale } = await import('mastodon/locales');
  await loadLocale();
  const [{ default: Mastodon }, { store }, { setupBrowserNotifications }] = await Promise.all([
    import('mastodon/containers/mastodon'),
    import('mastodon/store'),
    import('mastodon/actions/notifications'),
  ]);
  window.oldMastodonUpdate?.useClient(t, () => store.getState().get('compose'));
  root.render(<Mastodon locale={locale} />);
  store.dispatch(setupBrowserNotifications());
}

root.render(<p role="status">{t('old_mastodon.loading')}</p>);
applyLinkedLayout();
initializeLocale().then(() => restore()).then(session => {
  if (!session) { showLogin(); return; }
  return start(session);
}).catch(error => {
  if (window.oldMastodonUpdate?.recover(error)) return;
  sessionStorage.removeItem('old-mastodon:v4.3:session');
  showLogin(error.message);
});
