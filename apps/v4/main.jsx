import { verifyAccount } from '../adapter-auth/verify-account.mjs';
import { applyServerFeatures } from '../adapter-backfill/server-features.mjs';
import LanguageSelect from './language-select';
import AppearanceSelect from './appearance-select';
import LayoutSelect from './layout-select';
import { webSettings } from '../adapter-settings/web-settings.mjs';
import { applyLinkedLayout, startLayout } from '../adapter-layout/layout.mjs';
import {t} from '../adapter-i18n/intl.mjs';
import { defaultServer } from '../hosted/hosted.mjs';
import { askForPush, enablePush, pushSupported } from '../adapter-push/push.mjs';
import { setStaySignedIn, staySignedIn } from '../adapter-auth/signin.mjs';
import {initializeLocale,locale} from './locale';
import React from 'react';
import ReactDOM from 'react-dom';
import { json, signIn, restore, startGuest } from './session';
import { normalizeResponse } from './api';
import { settingsKey } from './settings';
const mount = document.getElementById('app');
class SignIn extends React.Component {
  state = {instance:defaultServer('mastodon.social'),busy:false,push:false,error:this.props.error || ''};
  submit = async event => {
    event.preventDefault(); this.setState({busy:true,error:''});
    try {
      // Ask the browser now: it only allows the question during a click.
      const push = this.state.push && await askForPush();
      await signIn(this.state.instance, {push});
    }
    catch(error) { this.setState({busy:false,error:error.message}); }
  };
  browse = () => {
    try { startGuest(this.state.instance); location.reload(); }
    catch(error) { this.setState({error:error.message}); }
  };
  render() {
    return <main className="login"><h1>Old Mastodon v4</h1><p>{t('old_mastodon.sign_in.subtitle',{version:'4.0.15'})}</p>
      <LanguageSelect/><AppearanceSelect /><LayoutSelect versionDefault="advanced" /><form onSubmit={this.submit}><label>{t('old_mastodon.sign_in.instance')}<input required value={this.state.instance} onChange={e => this.setState({instance:e.target.value})} /></label><label className="old-mastodon-push"><input type="checkbox" defaultChecked={staySignedIn()} onChange={e => setStaySignedIn(e.target.checked)} /> {t('old_mastodon.sign_in.stay')}</label>{pushSupported() && <label className="old-mastodon-push"><input type="checkbox" checked={this.state.push} onChange={e => this.setState({push:e.target.checked})} /> {t('old_mastodon.push.ask')}</label>}<button className="button" disabled={this.state.busy}>{t('old_mastodon.sign_in.submit')}</button> <button type="button" className="button button-secondary" onClick={this.browse}>{t('old_mastodon.sign_in.browse')}</button></form>
      {this.state.error && <p role="alert">{this.state.error}</p>}
      {this.props.retryVerification && <button type="button" className="button" onClick={() => location.reload()}>{t('old_mastodon.requests.retry')}</button>}
      <p>{t('old_mastodon.sign_in.password_note')}</p><a href="../">{t('old_mastodon.sign_in.choose_version')}</a>
    </main>;
  }
}
const showLogin = (error, retryVerification = false) => ReactDOM.render(<SignIn retryVerification={retryVerification} error={error}/>,mount);
const showLoading = () => ReactDOM.render(<p role="status">{t('old_mastodon.loading')}</p>,mount);
showLoading();
applyLinkedLayout();
initializeLocale().then(() => {
  showLoading();
  return restore();
}).then(async session => {
  if (!session) {showLogin(); return;}
  // Guests look around signed out (Mastodon 4.0's signed-out mode): no account, no token.
  const account = session.guest ? null : normalizeResponse(await verifyAccount(json, session));
  // Guests only see live timelines the server lets signed-out visitors read.
  if (account) sessionStorage.setItem('old-mastodon:v4:session',JSON.stringify({...session,accountId:account.id}));
  // Push notifications, if asked for on the sign-in screen (never blocks start-up).
  if (account) enablePush({ origin: session.origin, token: session.token, scope: session.scope, openUrl: location.origin + location.pathname + '#/notifications' });
  sessionStorage.setItem('old-mastodon:v4:cache-scope',session.origin + ':' + (account ? account.id : 'guest'));
  // The account's own preferences, as far as the REST API exposes them
  // (GET /api/v1/preferences). Errors and older servers keep the defaults.
  const [instance, preferences] = await Promise.all([
    json(session.origin,'/api/v2/instance').catch(() => null),
    account ? json(session.origin,'/api/v1/preferences',{headers:{Authorization:`Bearer ${session.token}`}}).catch(() => ({})) : {},
  ]);
  applyServerFeatures({ instance, preferences, account });
  const publicFeeds = instance?.configuration?.timelines_access?.live_feeds?.local === 'public';
  const pref = (key, fallback, valid = value => value !== undefined && value !== null) => valid(preferences?.[key]) ? preferences[key] : fallback;
  const displayMedia = pref('reading:expand:media','default',value => ['default','show_all','hide_all'].includes(value));
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey()) || '{}'); } catch { /* Use original defaults. */ }
  // Signed-out visitors always got the single-column layout from the server.
  // Layout: the sign-in screen's choice, else this version's footer setting, else
  // its original default (multi-column).
  const layout = account ? startLayout(settings, true) : { advanced: false, changed: false };
  if (layout.changed) { try { localStorage.setItem(settingsKey(), JSON.stringify(settings)); } catch { /* This tab only. */ } }
  const advanced = !!account && layout.advanced;
  const assetBase = new URL('./',location.href.split('#')[0]).pathname.replace(/\/$/,'');
  const initial = {
    meta:{domain:new URL(session.origin).host,...(account ? {me:account.id,access_token:session.token} : {}),locale,streaming_api_base_url:session.origin,
      translation_enabled:instance?.configuration?.translation?.enabled === true,advanced_layout:advanced,reduce_motion:matchMedia('(prefers-reduced-motion: reduce)').matches,auto_play_gif:pref('reading:autoplay:gifs',false),display_media:displayMedia,expand_spoilers:pref('reading:expand:spoilers',false),
      unfollow_modal:false,boost_modal:false,delete_modal:true,search_enabled:true,invites_enabled:false,
      repository:'matthewdeanmartin/old_mastodon',source_url:'https://github.com/matthewdeanmartin/old_mastodon',version:'4.0.15',
      mascot:assetBase+'/images/elephant_ui_plane.svg',profile_directory:false,is_staff:false,use_blurhash:false,use_pending_items:false,trends:!account,timeline_preview:!!account || publicFeeds,crop_images:true,disable_swiping:false,title:'Old Mastodon v4',
      ...webSettings('v4')},
    accounts:account ? {[account.id]:account} : {},
    media_attachments:{accept_content_types:Array.isArray(instance?.configuration?.media_attachments?.supported_mime_types) ? instance.configuration.media_attachments.supported_mime_types : ['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm','audio/mpeg']},
    compose:{default_privacy:pref('posting:default:visibility',account?.source?.privacy || 'public'),default_sensitive:pref('posting:default:sensitive',account?.source?.sensitive || false),default_language:pref('posting:default:language',account?.source?.language || locale)},
    settings:{...settings,onboarded:true,introductionVersion:20181216044202},languages:[['en','English','English']],
  };
  const element=document.createElement('script'); element.type='application/json'; element.id='initial-state'; element.textContent=JSON.stringify(initial); document.head.appendChild(element);
  const cdn=document.createElement('meta'); cdn.name='cdn-host'; cdn.content=assetBase; document.head.appendChild(cdn);
  document.body.classList.add('app-body');
  const {default:Mastodon,store}=await import('./frontend/mastodon/containers/mastodon');
  // Same root element as the original page: <div class="app-holder" id="mastodon">.
  mount.className='app-holder';
  ReactDOM.render(<Mastodon locale={locale}/>,mount);
}).catch(error => {
  if (!error.retryVerification) sessionStorage.removeItem('old-mastodon:v4:session');
  showLogin(error.message, error.retryVerification);
});
