import ServerLink from './server-link';
import LanguageSelect from './language-select';
import {t} from '../adapter-i18n/intl.mjs';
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
  state = {instance:'mastodon.social',busy:false,error:this.props.error || ''};
  submit = async event => {
    event.preventDefault(); this.setState({busy:true,error:''});
    try { await signIn(this.state.instance); }
    catch(error) { this.setState({busy:false,error:error.message}); }
  };
  render() {
    return <main className="login"><h1>Old Mastodon v1</h1><p>{t('old_mastodon.sign_in.subtitle',{version:'1.6.1'})}</p>
      <LanguageSelect/><form onSubmit={this.submit}><label>{t('old_mastodon.sign_in.instance')}<input required value={this.state.instance} onChange={e => this.setState({instance:e.target.value})} /></label><button className="button" disabled={this.state.busy}>{t('old_mastodon.sign_in.submit')}</button></form>
      {this.state.error && <p role="alert">{this.state.error}</p>}
      <p>{t('old_mastodon.sign_in.password_note')}</p><a href="../">{t('old_mastodon.sign_in.choose_version')}</a>
    </main>;
  }
}
const showLogin = error => ReactDOM.render(<SignIn error={error} />, mount);
ReactDOM.render(<p role="status">{t('old_mastodon.loading')}</p>, mount);
initializeLocale().then(()=>restore()).then(async session => {
  if (!session) { showLogin(); return; }
  const account = normalizeResponse(await json(session.origin, '/api/v1/accounts/verify_credentials', {headers:{Authorization:`Bearer ${session.token}`}}));
  sessionStorage.setItem('old-mastodon:v1:session',JSON.stringify({...session,accountId:account.id}));
  const [{default:UI},{default:configureStore},{connectUserStream}] = await Promise.all([
    import('./frontend/mastodon/features/ui'),
    import('./frontend/mastodon/store/configureStore'),
    import('./frontend/mastodon/actions/streaming')
  ]);
  const store = configureStore();
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey()) || '{}'); } catch { /* Invalid local preferences use upstream defaults. */ }
  store.dispatch({type:'STORE_HYDRATE', state:fromJS({
    meta:{me:account.id,access_token:session.token,locale,streaming_api_base_url:session.origin},
    accounts:{[account.id]:account},
    media_attachments:{accept_content_types:['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm']},
    compose:{me:account.id,default_privacy:account.source?.privacy || 'public',default_sensitive:account.source?.sensitive || false},
    settings:{...settings,onboarded:true},
  })});
  store.dispatch({type:'ACCOUNT_FETCH_SUCCESS',account});
  ReactDOM.render(<IntlProvider locale={locale} messages={messages}><Provider store={store}>
    <div className="historical-app"><HashRouter><Route path="/" component={UI} /></HashRouter>
    <footer className="version-tools"><LanguageSelect/><ServerLink path="/settings/preferences" /><a href="../">{t('old_mastodon.footer.switch_version')}</a><span>{t('old_mastodon.footer.status',{version:'1.6.1'})}</span><a href="https://github.com/matthewdeanmartin/old_mastodon">{t('old_mastodon.footer.source')}</a></footer></div>
  </Provider></IntlProvider>,mount);
  const disconnect = store.dispatch(connectUserStream());
  window.addEventListener('pagehide',disconnect,{once:true});
}).catch(error => {sessionStorage.removeItem('old-mastodon:v1:session'); showLogin(error.message);});
