import ServerLink from './server-link';
import React from 'react';
import ReactDOM from 'react-dom';
import english from 'react-intl/locale-data/en';
import { setLocale } from './frontend/mastodon/locales';
import messages from './frontend/mastodon/locales/en.json';
import { json, signIn, restore } from './session';
import { normalizeResponse } from './api';
import { settingsKey } from './settings';
import { installLogout } from './navigation';
setLocale({localeData:english,messages});
const mount = document.getElementById('app');
class SignIn extends React.Component {
  state = {instance:'mastodon.social',busy:false,error:this.props.error || ''};
  submit = async event => {
    event.preventDefault(); this.setState({busy:true,error:''});
    try { await signIn(this.state.instance); }
    catch(error) { this.setState({busy:false,error:error.message}); }
  };
  render() {
    return <main className="login"><h1>Old Mastodon v2</h1><p>Mastodon 2.9.4 · application restoration in progress</p>
      <form onSubmit={this.submit}><label>Instance<input required value={this.state.instance} onChange={e => this.setState({instance:e.target.value})} /></label><button className="button" disabled={this.state.busy}>Sign in</button></form>
      {this.state.error && <p role="alert">{this.state.error}</p>}
      <p>You authorize access on your instance. Your password stays there.</p><a href="../">Choose a version</a>
    </main>;
  }
}
const showLogin = error => ReactDOM.render(<SignIn error={error}/>,mount);
ReactDOM.render(<p role="status">Loading…</p>,mount);
restore().then(async session => {
  if (!session) {showLogin(); return;}
  const account = normalizeResponse(await json(session.origin,'/api/v1/accounts/verify_credentials',{headers:{Authorization:`Bearer ${session.token}`}}));
  sessionStorage.setItem('old-mastodon:v2:session',JSON.stringify({...session,accountId:account.id}));
  sessionStorage.setItem('old-mastodon:v2:cache-scope',session.origin + ':' + account.id);
  let settings = {};
  try { settings = JSON.parse(localStorage.getItem(settingsKey()) || '{}'); } catch { /* Use original defaults. */ }
  const advanced = settings.pagesAdvancedLayout !== false;
  const assetBase = new URL('./',location.href.split('#')[0]).pathname.replace(/\/$/,'');
  const initial = {
    meta:{me:account.id,access_token:session.token,locale:'en',streaming_api_base_url:session.origin,
      advanced_layout:advanced,reduce_motion:true,auto_play_gif:false,display_media:'default',expand_spoilers:false,
      unfollow_modal:false,boost_modal:false,delete_modal:true,search_enabled:true,invites_enabled:false,
      repository:'matthewdeanmartin/old_mastodon',source_url:'https://github.com/matthewdeanmartin/old_mastodon',version:'2.9.4',
      mascot:assetBase+'/images/elephant_ui_plane.svg',profile_directory:false,is_staff:false,use_blurhash:false,use_pending_items:false,trends:false,crop_images:true,disable_swiping:false,title:'Old Mastodon v2'},
    accounts:{[account.id]:account},
    media_attachments:{accept_content_types:['image/jpeg','image/png','image/gif','image/webp','video/mp4','video/webm','audio/mpeg']},
    compose:{default_privacy:account.source?.privacy || 'public',default_sensitive:account.source?.sensitive || false},
    settings:{...settings,onboarded:true,introductionVersion:20181216044202},languages:[['en','English','English']],
  };
  const element=document.createElement('script'); element.type='application/json'; element.id='initial-state'; element.textContent=JSON.stringify(initial); document.head.appendChild(element);
  const cdn=document.createElement('meta'); cdn.name='cdn-host'; cdn.content=assetBase; document.head.appendChild(cdn);
  document.body.classList.add('app-body');
  installLogout();
  const {default:Mastodon,store}=await import('./frontend/mastodon/containers/mastodon');
  const toggleLayout = () => {
    const next={...store.getState().get('settings').toJS(),pagesAdvancedLayout:!advanced};
    localStorage.setItem(settingsKey(),JSON.stringify(next)); location.reload();
  };
  ReactDOM.render(<div className="historical-app"><Mastodon locale="en"/><footer className="version-tools"><ServerLink path="/settings/preferences" /><a href="../">Switch version</a><span>v2.9.4 · restoration in progress</span><button onClick={toggleLayout}>{advanced ? 'Use single-column layout' : 'Use advanced layout'}</button><a href="https://github.com/matthewdeanmartin/old_mastodon">Source</a></footer></div>,mount);
}).catch(error => {sessionStorage.removeItem('old-mastodon:v2:session');showLogin(error.message);});
