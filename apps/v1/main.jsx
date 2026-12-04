import LanguageSelect from './language-select';
import AppearanceSelect from './appearance-select';
import {t} from '../adapter-i18n/intl.mjs';
import { defaultServer } from '../hosted/hosted.mjs';
import { webSettings } from '../adapter-settings/web-settings.mjs';
import { askForPush, enablePush, pushSupported } from '../adapter-push/push.mjs';
import { setStaySignedIn, staySignedIn } from '../adapter-auth/signin.mjs';
import {initializeLocale,locale,messages} from './locale';
import React from 'react';
import ReactDOM from 'react-dom';
import { Provider } from 'react-redux';
import { IntlProvider } from 'react-intl';
import { HashRouter, Route } from 'react-router-dom';
import { fromJS } from 'immutable';
import { json, signIn, restore } from './session';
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
  render() {
    return <main className="login"><h1>Old Mastodon v1</h1><p>{t('old_mastodon.sign_in.subtitle',{version:'1.6.1'})}</p>
      <LanguageSelect/><AppearanceSelect experimentalVersion="1.6" /><form onSubmit={this.submit}><label>{t('old_mastodon.sign_in.instance')}<input required value={this.state.instance} onChange={e => this.setState({instance:e.target.value})} /></label><label className="old-mastodon-push"><input type="checkbox" defaultChecked={staySignedIn()} onChange={e => setStaySignedIn(e.target.checked)} /> {t('old_mastodon.sign_in.stay')}</label>{pushSupported() && <label className="old-mastodon-push"><input type="checkbox" checked={this.state.push} onChange={e => this.setState({push:e.target.checked})} /> {t('old_mastodon.push.ask')}</label>}<button className="button" disabled={this.state.busy}>{t('old_mastodon.sign_in.submit')}</button></form>
      {this.state.error && <p role="alert">{this.state.error}</p>}
      <p>{t('old_mastodon.sign_in.password_note')}</p><p>{t('old_mastodon.sign_in.browse_unavailable')}</p><a href="../">{t('old_mastodon.sign_in.choose_version')}</a>
    </main>;
  }
}
const showLogin = error => ReactDOM.render(<SignIn error={error} />, mount);
const showLoading = () => ReactDOM.render(<p role="status">{t('old_mastodon.loading')}</p>, mount);
showLoading();
initializeLocale().then(() => {
  showLoading();
  return restore();
}).then(async session => {
  if (!session) { showLogin(); return; }
  const account = normalizeResponse(await json(session.origin, '/api/v1/accounts/verify_credentials', {headers:{Authorization:`Bearer ${session.token}`}}));
  sessionStorage.setItem('old-mastodon:v1:session',JSON.stringify({...session,accountId:account.id}));
  // Push notifications, if asked for on the sign-in screen (never blocks start-up).
  if (account) enablePush({ origin: session.origin, token: session.token, scope: session.scope, openUrl: location.origin + location.pathname + '#/notifications' });
  // The account's own preferences, as far as the REST API exposes them
  // (GET /api/v1/preferences). Errors and older servers keep the defaults.
  const preferences = account ? await json(session.origin,'/api/v1/preferences',{headers:{Authorization:`Bearer ${session.token}`}}).catch(() => ({})) : {};
  const pref = (key, fallback, valid = value => value !== undefined && value !== null) => valid(preferences?.[key]) ? preferences[key] : fallback;
  const [{default:UI},{default:configureStore},{connectUserStream}] = await Promise.all([
    import('./frontend/mastodon/features/ui'),
    import('./frontend/mastodon/store/configureStore'),
    import('./frontend/mastodon/actions/streaming')
  ]);
  const store = configureStore();
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey()) || '{}'); } catch { /* Invalid local preferences use upstream defaults. */ }
  store.dispatch({type:'STORE_HYDRATE', state:fromJS({
    meta:{me:account.id,access_token:session.token,locale,streaming_api_base_url:session.origin,auto_play_gif:pref('reading:autoplay:gifs',false),...webSettings('v1')},
    accounts:{[account.id]:account},
    media_attachments:{accept_content_types:['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm']},
    compose:{me:account.id,default_privacy:pref('posting:default:visibility',account.source?.privacy || 'public'),default_sensitive:pref('posting:default:sensitive',account.source?.sensitive || false)},
    settings:{...settings,onboarded:true},
  })});
  store.dispatch({type:'ACCOUNT_FETCH_SUCCESS',account});
  ReactDOM.render(<IntlProvider locale={locale} messages={messages}><Provider store={store}>
    <div className="historical-app"><HashRouter><Route path="/" component={UI} /></HashRouter>
    </div>
  </Provider></IntlProvider>,mount);
  const disconnect = store.dispatch(connectUserStream());
  window.addEventListener('pagehide',disconnect,{once:true});
}).catch(error => {sessionStorage.removeItem('old-mastodon:v1:session'); showLogin(error.message);});
