import React from 'react';
import ReactDOM from 'react-dom';
import { createStore } from 'redux';
import { Provider, connect } from 'react-redux';
import { IntlProvider } from 'react-intl';
import { fromJS } from 'immutable';
import DOMPurify from 'dompurify';
import Column from '../../upstream/v1/app/javascript/mastodon/components/column';
import Avatar from '../../upstream/v1/app/javascript/mastodon/components/avatar';
import DisplayName from '../../upstream/v1/app/javascript/mastodon/components/display_name';
import StatusContent from '../../upstream/v1/app/javascript/mastodon/components/status_content';
import { json, signIn, restore, logout } from './session';

const store = createStore((state = { session:null, account:null, statuses:[], error:'', loading:true }, action) => action.type === 'update' ? { ...state, ...action.data } : state);
const update = data => store.dispatch({ type:'update', data });
function safeUrl(value) {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
function safePost(post) {
  return { ...post, mentions:(post.mentions || []).map(mention => ({...mention, url:safeUrl(mention.url)})), url:safeUrl(post.url), account:{ ...post.account, url:safeUrl(post.account.url), avatar:safeUrl(post.account.avatar), avatar_static:safeUrl(post.account.avatar_static) }, reblog:post.reblog ? safePost(post.reblog) : null };
}
const clean = text => DOMPurify.sanitize(text || '', { ALLOWED_TAGS:['p','br','a','span','strong','em'], ALLOWED_ATTR:['href','class','rel'] });
const escape = text => (text || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function normalize(raw) {
  return fromJS({ ...raw, translation:null, mentions:raw.mentions || [], spoiler_text:raw.spoiler_text || '', contentHtml:clean(raw.content), spoilerHtml:escape(raw.spoiler_text), search_index:(raw.content || '').replace(/<[^>]*>/g, ''), account:{ ...raw.account, display_name_html:escape(raw.account.display_name || raw.account.username) } });
}
async function load(more = false) {
  const { session, statuses } = store.getState();
  update({ loading:true, error:'' });
  try {
    const suffix = more && statuses.length ? `?max_id=${encodeURIComponent(statuses[statuses.length - 1].id)}` : '';
    const response = await json(session.origin, '/api/v1/timelines/home' + suffix, { headers:{ Authorization:`Bearer ${session.token}` } });
    const data = response.map(safePost);
    update({ statuses:more ? [...statuses, ...data.filter(item => !statuses.some(existing => existing.id === item.id))] : data });
  } catch (error) { update({ error:error.message }); }
  finally { update({ loading:false }); }
}
class App extends React.Component {
  state = { instance:'mastodon.social', busy:false };
  login = async event => {
    event.preventDefault(); this.setState({busy:true});
    try { await signIn(this.state.instance); } catch(error) { update({error:error.message}); this.setState({busy:false}); }
  };
  render() {
    const { session, account, statuses, error, loading } = this.props;
    return <div className="standalone"><aside><h1>Old Mastodon v1</h1><p>v1.6.1 · early preview</p>{account ? <div><p>Signed in as @{account.acct}</p><button onClick={logout}>Log out</button><p><a href={`${session.origin}/settings/profile`}>Account settings on your instance</a></p><p><a href={`${session.origin}/web`}>Open full instance interface</a></p></div> : <form onSubmit={this.login}><label>Instance<input value={this.state.instance} onChange={event => this.setState({instance:event.target.value})} required /></label><button disabled={this.state.busy || loading}>Sign in</button></form>}{error && <p role="alert">{error}</p>}<footer><a href="../">Choose a version</a><a href="https://github.com/matthewdeanmartin/old_mastodon">Source · AGPLv3</a><p>Timeline preview. Posting and other controls are still being ported.</p><p>Independent project. Rebranding is planned; see the version picker.</p></footer></aside><Column><h2 className="column-header">Home</h2>{account && <button disabled={loading} onClick={() => load()}>Refresh</button>}<div className="scrollable" aria-busy={loading}>{loading && <p role="status">Loading…</p>}{!loading && account && !statuses.length && <p>Your home timeline is empty.</p>}{statuses.map(raw => { const post = raw.reblog || raw; const status = normalize(post); return <article className="status" key={raw.id}>{raw.reblog && <p>Boosted by @{raw.account.acct}</p>}<a className="status__display-name" href={post.account.url}><span className="status__avatar"><Avatar account={status.get('account')} size={48} /></span><DisplayName account={status.get('account')} /></a><StatusContent status={status} /><a href={post.url || `${session.origin}/web/statuses/${encodeURIComponent(post.id)}`}>Open post on instance</a></article>; })}{account && statuses.length > 0 && <button disabled={loading} onClick={() => load(true)}>Load older posts</button>}</div></Column></div>;
  }
}
const ConnectedApp = connect(state => state)(App);
ReactDOM.render(<Provider store={store}><IntlProvider locale="en"><ConnectedApp /></IntlProvider></Provider>, document.getElementById('app'));
restore().then(async session => {
  if (!session) { update({loading:false}); return; }
  const account = await json(session.origin, '/api/v1/accounts/verify_credentials', { headers:{Authorization:`Bearer ${session.token}`} });
  update({session, account}); await load();
}).catch(error => { sessionStorage.removeItem('old-mastodon:v1:session'); update({session:null, account:null, error:error.message, loading:false}); });
