// Mastodon as it looked in August 2016, before the React rewrite: the server-
// rendered dashboard, profile and post pages (upstream/v0/app/views), rebuilt as
// a single-page app with the original markup and stylesheet. Each component
// names the template it mirrors. Clickable boost/favourite counters and "load
// more" paging are additions; the originals were read-only.
import React, { useEffect, useState } from 'react';
import { HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, clean, displayName, entryClasses, plainText, properStatus, relativeTime, session } from './api';
import { instanceUrl } from './navigation';
import { logout } from './session';
import { t, tParts } from '../adapter-i18n/intl.mjs';
import { quoteView } from '../adapter-backfill/quotes.mjs';
import { withoutInlineQuote } from '../adapter-backfill/quote-import.mjs';
import { Composer, ComposeProvider, PostActions } from './composer';
import { Poll } from './poll';
import KeyboardHelp from './keyboard-help';

const accountPath = account => `/@${account.acct}`;
const statusPath = status => `/@${status.account.acct}/${status.id}`;
const streamLabel = key => t('old_mastodon.stream.' + key);
const signedIn = () => !!session()?.token;

// Where a link inside a post or bio leads in this app, if anywhere: hashtags
// open the tag feed and mentions open the profile, instead of leaving for the
// server's own pages. Other links still go out.
export function internalPath(anchor, mentions = []) {
  let url;
  try { url = new URL(anchor.getAttribute('href') || '', location.href); } catch { return null; }
  const classes = (anchor.getAttribute('class') || '').split(/\s+/);
  const rel = (anchor.getAttribute('rel') || '').split(/\s+/);
  const local = url.origin === session()?.origin;
  const tag = url.pathname.match(/^\/tags\/([^/]+)\/?$/);
  if (tag && (classes.includes('hashtag') || rel.includes('tag') || local)) return `/tags/${decodeURIComponent(tag[1])}`;
  const mention = mentions.find(item => item.url === url.href);
  if (mention) return `/@${mention.acct}`;
  const profile = url.pathname.match(/^\/@([^/]+)\/?$/);
  if (profile && (classes.includes('mention') || local)) return `/@${decodeURIComponent(profile[1])}${local ? '' : `@${url.host}`}`;
  return null;
}

// Server HTML (a post or a bio) whose hashtag and mention links stay in the app.
function ServerHtml({ html, mentions, className }) {
  const navigate = useNavigate();
  return (
    <div className={className} dangerouslySetInnerHTML={{ __html: clean(html) }}
      onClick={event => {
        const anchor = event.target.closest('a');
        if (!anchor || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const path = internalPath(anchor, mentions);
        if (path) { event.preventDefault(); navigate(path); }
      }} />
  );
}

// app/views/application/_logo.html.erb
export const Logo = ({ dim }) => (
  <svg xmlns="http://www.w3.org/2000/svg" width={dim} height={dim} className="mastodon" viewBox="-100 0 1390 750" aria-hidden="true">
    <circle cx="600" cy="380" r="500" fill="#9baec8" className="mastodon-backdrop" />
    <path fill="#282c37" d="M500 200l130-60h140l160 130-90 160-250 45-150-24-26 56 16 83h60l10 40-50 50-80-40-60-160 90-180" className="mastodon-shape" />
    <path fill="#282c37" d="M442.1204 451.3337l-42.08-151.3737-.0425.0424-89.993 180.007 60.002 159.9848 80.003 40.0015 49.9913-49.9913-10.011-40.0015h-59.981l-16.0134-82.994 26.003-56.015 2.121.3393z" className="mastodon-shape" />
    <path fill="#282c37" d="M498.2625 201.7378L400.0403 299.96l42.08 151.3737 147.8742 23.67.5515-.106-92.2835-273.16z" className="mastodon-shape" />
    <path fill="#282c37" d="M498.2625 201.7378l92.2835 273.16.7635-.1273L770.0862 140.06l-.0848-.0637H629.996l-129.9943 60.0023-1.7392 1.7392z" className="mastodon-shape" />
    <path fill="#282c37" d="M770.0862 140.06L591.3095 474.7705l248.684-44.7737 90.014-160.006L770.0862 140.06z" className="mastodon-shape" />
    <path fill="#fff" d="M440 450l-40 80-170-20L70 390-80 230 0 390l100 100 120 100 120 20h130l90-140" className="mastodon-shape" />
    <path fill="#d9e1e8" d="M268 516L120 360 80 260l70 90 110 90 59 22-8 18 15 41" className="mastodon-shape" />
    <path fill="#282c37" d="M780 190l110 80-80 140-40-80" className="mastodon-shape" />
  </svg>
);

// This site's own line, shown in each footer.
const VersionLinks = () => (
  <span className="pages-version-links">
    Old Mastodon: <a href="../settings/?from=v0">{t('old_mastodon.settings.title')}</a>
    {' · '}<a href="../">{t('old_mastodon.footer.other_versions')}</a>
    {' · '}<KeyboardHelp />
  </span>
);

const domain = () => new URL(session().origin).host;

function Avatar({ account, className }) {
  return <picture>
    {account.avatar_static && <source media="(prefers-reduced-motion: reduce)" srcSet={account.avatar_static} />}
    <img src={account.avatar} alt="" className={className} />
  </picture>;
}

// app/views/layouts/public.html.haml. In 2016 these public pages had no
// navigation (you went home with the browser); this app adds one link back.
const PublicLayout = ({ children }) => (
  <>
    <div className="container">
      <div className="pages-public-nav">
        {signedIn()
          ? <Link to="/"><i className="fa fa-chevron-left" aria-hidden="true" /> Home</Link>
          : <a href={`${location.pathname}?sign_in`}><i className="fa fa-sign-in" aria-hidden="true" /> {t('old_mastodon.sign_in.submit')}</a>}
      </div>
      {children}
    </div>
    <div className="footer">
      <Link to="/" className="domain">{domain()}</Link>
      <span className="powered-by"> // powered by <a href="https://github.com/Gargron/mastodon" rel="noopener noreferrer" target="_blank">Mastodon</a></span>
      <VersionLinks />
    </div>
  </>
);

const streamIcons = {
  notifications: 'bell', bookmarks: 'bookmark', favourites: 'star', conversations: 'envelope',
  local: 'users', federated: 'globe', trending: 'line-chart',
};

function SidebarLinks({ lists, selected }) {
  const [attempt, setAttempt] = useState(0);
  const state = useLoad(() => api(lists ? '/api/v1/lists' : '/api/v1/followed_tags?limit=20'), attempt);
  if (state.error) return <div role="alert">{state.error} <button onClick={() => setAttempt(n => n + 1)}>{t('old_mastodon.requests.retry')}</button></div>;
  if (!state.value) return <span role="status">{t('old_mastodon.loading')}</span>;
  const items = lists ? state.value.data : state.value.data.slice(0, 20);
  if (!items.length) return <span role="status">{streamLabel(lists ? 'empty_lists' : 'empty_tags')}</span>;
  return <ul>{items.map(item => lists ?
    <li key={item.id} className={selected === item.id ? 'active' : ''}><Link to={'/lists/' + encodeURIComponent(item.id)}
      aria-current={selected === item.id ? 'page' : undefined}>{item.title}</Link></li> :
    <li key={item.name}><Link to={'/tags/' + encodeURIComponent(item.name)}>#{item.name}</Link></li>)}</ul>;
}

function SidebarDirectory({ lists, selected }) {
  const [expanded, setExpanded] = useState(!!selected);
  return <li className="shark-followed-tags">
    <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
      <i className={'fa fa-' + (lists ? 'list' : 'hashtag')} aria-hidden="true" /> {streamLabel(lists ? 'lists' : 'tags')}
    </button>
    {expanded && <SidebarLinks lists={lists} selected={selected} />}
  </li>;
}

// app/views/layouts/dashboard.html.haml
function DashboardLayout({ me, title = 'Mastodon', active = 'home', children, raw, headingRef, listId }) {
  return (
    <>
      <div className="dashboard-wrapper">
        <div className="dashboard__sidebar">
          <div className="dashboard__top-bar alternate">&nbsp;</div>
          <div className="dashboard__current-user">
            <Link to={accountPath(me)}>
              <Avatar account={me} className="dashboard__current-user__avatar" />
              <strong className="dashboard__current-user__display-name">{displayName(me)}</strong>
              <span className="dashboard__current-user__username">@{me.username}</span>
            </Link>
          </div>
          <ul>
            <li className={active === 'home' ? 'active' : ''}><Link to="/"><i className="fa fa-home" aria-hidden="true" /> Home</Link></li>
            {Object.keys(streamIcons).map(kind => <li key={kind} className={active === kind ? 'active' : ''}>
              <Link to={'/' + kind} aria-current={active === kind ? 'page' : undefined}>
                <i className={'fa fa-' + streamIcons[kind]} aria-hidden="true" /> {streamLabel(kind)}
              </Link>
            </li>)}
            <SidebarDirectory lists selected={listId} />
            <SidebarDirectory />
            <li><a href={instanceUrl('/oauth/authorized_applications')} title={t('old_mastodon.server_link.hint')}><i className="fa fa-shield" aria-hidden="true" /> Authorized apps</a></li>
            <li className={active === 'settings' ? 'active' : ''}><Link to="/settings"><i className="fa fa-user" aria-hidden="true" /> Edit profile</Link></li>
          </ul>
        </div>
        <div className="dashboard__content">
          <div className="dashboard__top-bar">
            <span role="heading" aria-level="1" tabIndex={-1} ref={headingRef}>{title}</span>
            <ul>
              <li><a href={instanceUrl('/auth/edit')} title="Change password" aria-label="Change password"><i className="fa fa-gear" aria-hidden="true" /></a></li>
              <li><a href="#" title="Sign out" aria-label="Sign out" onClick={event => { event.preventDefault(); logout(); }}><i className="fa fa-sign-out" aria-hidden="true" /></a></li>
            </ul>
          </div>
          {children && <div className="dashboard__content__content">{children}</div>}
          {raw}
        </div>
      </div>
      <div className="footer">
        <div className="domain">{domain()}</div>
        <VersionLinks />
      </div>
    </>
  );
}

// The boost/favourite counters were read-only in 2016; here they toggle.
function Counter({ status, kind, onChange }) {
  const active = kind === 'reblog' ? status.reblogged : status.favourited;
  const count = kind === 'reblog' ? status.reblogs_count : status.favourites_count;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const toggle = async () => {
    if (busy) return;
    if (!signedIn()) { location.assign(`${location.pathname}?sign_in`); return; }
    const action = kind === 'reblog' ? (active ? 'unreblog' : 'reblog') : (active ? 'unfavourite' : 'favourite');
    setBusy(true);
    setError('');
    try {
      const { data } = await api(`/api/v1/statuses/${status.id}/${action}`, { method: 'POST' });
      onChange(data.reblog && kind === 'reblog' ? data.reblog : data);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  const label = kind === 'reblog' ? (active ? 'Undo boost' : 'Boost') : (active ? 'Remove favourite' : 'Favourite');
  return (
    <><button type="button" className={`counter-btn ${active ? (kind === 'reblog' ? 'reblogged' : 'favourited') : ''}`}
      aria-label={label} aria-pressed={!!active} aria-disabled={busy} title={label} onClick={toggle}>
      <i className={`fa fa-${kind === 'reblog' ? 'retweet' : 'star'}`} aria-hidden="true" />
      <span className="counter-number">{count}</span>
    </button>{error && <span role="alert">{error}</span>}</>
  );
}

function Attachments({ status }) {
  const [revealed, setRevealed] = useState(false);
  if (!status.media_attachments?.length) return null;
  return <div className="content">
    {status.sensitive && <button type="button" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}>
      {t(revealed ? 'old_mastodon.reader.hide_sensitive' : 'old_mastodon.reader.show_sensitive')}
    </button>}
    {(!status.sensitive || revealed) && status.media_attachments.map(media => (
      <div key={media.id}>
        {media.type === 'image' ? <a href={media.url}><img className="attachment-preview" loading="lazy"
          src={media.preview_url || media.url} alt={media.description || t('old_mastodon.reader.open_media')} /></a> :
          <a href={media.url || media.remote_url}>{media.description || t('old_mastodon.reader.open_media')}</a>}
      </div>
    ))}
  </div>;
}

// app/views/stream_entries/_status.html.haml
function Quote({ quote, context, nested }) {
  const target = quote.quoted_status;
  if (quote.state === 'accepted') {
    const id = target?.id || quote.quoted_status_id;
    if (nested && id) return <Link to={'/statuses/' + encodeURIComponent(id)}>{t('old_mastodon.quote.open')}</Link>;
    if (target?.account && target.id) return <blockquote className="quoted-entry" aria-label={t('old_mastodon.quote.label')}>
      <StatusEntry status={target} context={context} nested />
    </blockquote>;
  }
  const message = quoteView(quote);
  return <p className="content">{t(message.id || 'old_mastodon.quote.unavailable', message.values)}</p>;
}

function StatusEntry({ status: initial, context, nested, notice, onUnbookmark, onUnfavourite, ...position }) {
  const [change, setChange] = useState(null);
  const status = change?.initial === initial ? change.status : initial;
  const proper = properStatus(status);
  const filters = [...(status.filtered || []), ...(status.reblog?.filtered || [])].map(result => result.filter)
    .filter(filter => filter?.context?.includes(context) && (!filter.expires_at || Date.parse(filter.expires_at) > Date.now()));
  const [disclosed, setDisclosed] = useState(null);
  const [expanded, setExpanded] = useState(null);
  const titles = [...new Set(filters.map(filter => filter.title).filter(Boolean))].join(', ');
  const warning = JSON.stringify([proper.id, proper.edited_at, filters.map(filter => [filter.id, filter.title])]);
  const contentKey = JSON.stringify([proper.id, proper.edited_at, proper.spoiler_text]);
  if (filters.some(filter => filter.filter_action === 'hide')) return null;
  if (filters.length && disclosed !== warning) return <div className="entry"><div className="content">
    {titles || t('old_mastodon.quote.filtered')}{' '}<button type="button" onClick={() => setDisclosed(warning)}>{t('old_mastodon.reader.show_anyway')}</button>
  </div></div>;
  const update = changed => setChange({ initial, status: status.reblog ? { ...status, reblog: { ...status.reblog, ...changed } } : { ...status, ...changed } });
  return (
    <div className={entryClasses(status, position)}>
      {notice && <div className="pre-header">{notice}</div>}
      {status.reblog && (
        <div className="pre-header">
          <i className="fa fa-retweet" aria-hidden="true" /> Shared by <Link to={accountPath(status.account)} className="name">{displayName(status.account)}</Link>
        </div>
      )}
      <div className="entry__container">
        <div className="avatar"><Avatar account={proper.account} /></div>
        <div className="entry__container__container">
          <div className="header">
            <div className="header__left">
              <Link to={accountPath(proper.account)} className="name"><strong>{displayName(proper.account)}</strong> @{proper.account.acct}</Link>
              {' '}<Link to={statusPath(proper)} className="time"><span title={proper.created_at}>{relativeTime(proper.created_at)}</span></Link>
              {proper.edited_at && <> <time className="time" dateTime={proper.edited_at} title={proper.edited_at}>{t('old_mastodon.reader.edited', { date: relativeTime(proper.edited_at) })}</time></>}
            </div>
            <div className="header__right">
              <Counter status={proper} kind="reblog" onChange={update} />
              <Counter status={proper} kind="favourite" onChange={changed => {
                update(changed);
                if (!changed.favourited) onUnfavourite?.();
              }} />
            </div>
          </div>
          {proper.spoiler_text && <p className="content"><strong>{proper.spoiler_text}</strong>{' '}
            <button type="button" aria-expanded={expanded === contentKey} onClick={() => setExpanded(expanded === contentKey ? null : contentKey)}>
              {t(expanded === contentKey ? 'old_mastodon.reader.show_less' : 'old_mastodon.reader.show_more')}
            </button>
          </p>}
          {(!proper.spoiler_text || expanded === contentKey) && <>
            <ServerHtml className="content" html={proper.quote ? withoutInlineQuote(proper.content) : proper.content} mentions={proper.mentions} />
            <Attachments key={contentKey + proper.sensitive} status={proper} />
            {proper.poll && <Poll key={proper.poll.id} poll={proper.poll} />}
            {proper.quote && <Quote quote={proper.quote} context={context} nested={nested} />}
          </>}
          {(position.center || onUnbookmark) && !nested && signedIn() && <BookmarkAction status={proper} saved={!!onUnbookmark || !!proper.bookmarked}
            onUpdated={changed => { update(changed); if (!changed.bookmarked) onUnbookmark?.(); }} />}
          {position.center && !nested && signedIn() && <PostActions key={proper.id} status={proper} onUpdated={update} />}
        </div>
      </div>
    </div>
  );
}

function BookmarkAction({ status, saved, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function toggle() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const action = saved ? 'unbookmark' : 'bookmark';
      const { data } = await api('/api/v1/statuses/' + encodeURIComponent(status.id) + '/' + action, { method: 'POST' });
      onUpdated(data);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  return <div className="content">
    <button type="button" aria-pressed={saved} aria-disabled={busy} onClick={toggle}>{streamLabel(saved ? 'remove_bookmark' : 'bookmark')}</button>
    {error && <span role="alert">{error}</span>}
  </div>;
}

// will_paginate, as in accounts/show.html.haml ("Prev" / "Next").
const Pagination = ({ base, maxId, next, parameter = 'max_id' }) => (
  <div className="pagination">
    {maxId
      ? <a className="previous_page" href="#" onClick={event => { event.preventDefault(); history.back(); }}><i className="fa fa-chevron-left" aria-hidden="true" /> Prev</a>
      : <span className="previous_page disabled"><i className="fa fa-chevron-left" aria-hidden="true" /> Prev</span>}
    {next
      ? <Link className="next_page" to={`${base}?${parameter}=${encodeURIComponent(next)}`}>Next <i className="fa fa-chevron-right" aria-hidden="true" /></Link>
      : <span className="next_page disabled">Next <i className="fa fa-chevron-right" aria-hidden="true" /></span>}
  </div>
);

const Nothing = ({ text = 'There is nothing here!' }) => <p className="nothing-here">{text}</p>;

// Loads data for a page and re-loads when its key changes.
function useLoad(load, key) {
  const [state, setState] = useState({ loading: true });
  useEffect(() => {
    let live = true;
    setState({ loading: true });
    load().then(value => live && setState({ value }), error => live && setState({ error: error.message }));
    return () => { live = false; };
  }, [key]);
  return state;
}

const accountCache = new Map();
async function lookup(acct) {
  if (!accountCache.has(acct)) accountCache.set(acct, api(`/api/v1/accounts/lookup?acct=${encodeURIComponent(acct)}`).then(r => r.data));
  return accountCache.get(acct);
}
const maxIdFrom = location => new URLSearchParams(location.search).get('max_id');

// app/views/accounts/_header.html.haml
const AccountHeader = ({ account, active }) => (
  <div className="card" style={{ backgroundImage: `url(${account.header})` }}>
    <div className="avatar"><Avatar account={account} /></div>
    <h1 className="name">{displayName(account)} <small>@{account.acct}</small></h1>
    <div className="details">
      {[['posts', 'Posts', account.statuses_count, ''], ['following', 'Following', account.following_count, '/following'], ['followers', 'Followers', account.followers_count, '/followers']].map(([key, label, count, suffix]) => (
        <div key={key} className={`counter ${active === key ? 'active' : ''}`}>
          <Link to={accountPath(account) + suffix}>
            <span className="counter-label">{label}</span>
            <span className="counter-number">{count}</span>
          </Link>
        </div>
      ))}
      <ServerHtml className="bio" html={account.note} />
    </div>
  </div>
);

// app/views/accounts/show.html.haml
function AccountPage({ acct }) {
  const maxId = maxIdFrom(useLocation());
  const state = useLoad(async () => {
    const account = await lookup(acct);
    const { data, next } = await api(`/api/v1/accounts/${account.id}/statuses?limit=20${maxId ? `&max_id=${maxId}` : ''}`);
    return { account, statuses: data, next };
  }, `${acct}:${maxId}`);
  useEffect(() => { if (state.value) document.title = `${displayName(state.value.account)} - Mastodon`; }, [state.value]);
  if (!state.value) return <PublicLayout><Nothing text={state.error || t('old_mastodon.loading')} /></PublicLayout>;
  const { account, statuses, next } = state.value;
  return (
    <PublicLayout>
      <AccountHeader account={account} active="posts" />
      <div className="activity-stream">
        {statuses.map(status => <StatusEntry context="account" key={status.id} status={status} />)}
      </div>
      {statuses.length === 0 && <Nothing />}
      <Pagination base={accountPath(account)} maxId={maxId} next={next} />
    </PublicLayout>
  );
}

// app/views/accounts/_grid_card.html.haml
const GridCard = ({ account }) => {
  const note = plainText(account.note);
  return (
    <div className="account-grid-card">
      <div className="account-grid-card__header">
        <div className="avatar"><Avatar account={account} /></div>
        <div className="name">
          <Link to={accountPath(account)}>
            <span className="display_name">{displayName(account)}</span>
            <span className="username">@{account.acct}</span>
          </Link>
        </div>
      </div>
      <p className="note">{note.length > 150 ? `${note.slice(0, 147)}...` : note}</p>
    </div>
  );
};

// app/views/accounts/followers.html.haml and following.html.haml
function FollowPage({ acct, kind }) {
  const maxId = maxIdFrom(useLocation());
  const state = useLoad(async () => {
    const account = await lookup(acct);
    const { data, next } = await api(`/api/v1/accounts/${account.id}/${kind}?limit=40${maxId ? `&max_id=${maxId}` : ''}`);
    return { account, accounts: data, next };
  }, `${acct}:${kind}:${maxId}`);
  if (!state.value) return <PublicLayout><Nothing text={state.error || t('old_mastodon.loading')} /></PublicLayout>;
  const { account, accounts, next } = state.value;
  return (
    <PublicLayout>
      <AccountHeader account={account} active={kind} />
      <div className="accounts-grid">
        {accounts.map(item => <GridCard key={item.id} account={item} />)}
        {accounts.length === 0 && <Nothing />}
      </div>
      <Pagination base={`${accountPath(account)}/${kind}`} maxId={maxId} next={next} />
    </PublicLayout>
  );
}

// app/views/stream_entries/show.html.haml with include_threads
function StatusPage() {
  const { statusId } = useParams();
  const state = useLoad(async () => {
    const [{ data: status }, { data: context }] = await Promise.all([api(`/api/v1/statuses/${statusId}`), api(`/api/v1/statuses/${statusId}/context`)]);
    return { status, context };
  }, statusId);
  if (!state.value) return <PublicLayout><Nothing text={state.error || t('old_mastodon.loading')} /></PublicLayout>;
  const { status, context } = state.value;
  return (
    <PublicLayout>
      <div className="activity-stream activity-stream-headless">
        {context.ancestors.map(item => <StatusEntry context="thread" key={item.id} status={item} predecessor />)}
        <StatusEntry context="thread" key={status.id} status={status} center />
        {context.descendants.map(item => <StatusEntry context="thread" key={item.id} status={item} successor />)}
      </div>
    </PublicLayout>
  );
}

// Not in 2016 (hashtags arrived later that year): the tag's public feed, laid
// out like a profile page so hashtags in posts have somewhere to go.
function TagFollow({ tag }) {
  const path = '/api/v1/tags/' + encodeURIComponent(tag);
  const [following, setFollowing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let current = true;
    api(path).then(({ data }) => { if (current) setFollowing(data.following); }).catch(() => {});
    return () => { current = false; };
  }, [path]);
  if (typeof following !== 'boolean') return null;
  const toggle = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api(path + (following ? '/unfollow' : '/follow'), { method: 'POST' });
      setFollowing(data.following);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  return <>
    <button type="button" className="btn" aria-pressed={following} disabled={busy} onClick={toggle}>
      {t(following ? 'old_mastodon.tag.unfollow' : 'old_mastodon.tag.follow')}
    </button>
    {error && <p role="alert">{error}</p>}
  </>;
}

function TagPage() {
  const { tag } = useParams();
  const maxId = maxIdFrom(useLocation());
  const state = useLoad(() => api(`/api/v1/timelines/tag/${encodeURIComponent(tag)}?limit=20${maxId ? `&max_id=${maxId}` : ''}`), `${tag}:${maxId}`);
  useEffect(() => { document.title = `#${tag} - Mastodon`; }, [tag]);
  return (
    <PublicLayout>
      <div className="card tag-card"><h1 className="name">#{tag}</h1>{signedIn() && <TagFollow tag={tag} key={tag} />}</div>
      <div className="activity-stream">
        {state.value?.data.map(status => <StatusEntry context="public" key={status.id} status={status} />)}
      </div>
      {!state.value && <Nothing text={state.error || t('old_mastodon.loading')} />}
      {state.value && state.value.data.length === 0 && <Nothing />}
      {state.value && <Pagination base={`/tags/${encodeURIComponent(tag)}`} maxId={maxId} next={state.value.next} />}
    </PublicLayout>
  );
}

const notificationKeys = {
  favourite: 'stream.favourite', reblog: 'stream.reblog', follow: 'stream.follow', follow_request: 'stream.follow_request',
  mention: 'stream.mention', status: 'stream.status', update: 'stream.update', quote: 'notification.quote',
  quoted_update: 'notification.quoted_update', poll: 'stream.poll', 'admin.sign_up': 'stream.admin.sign_up',
  'admin.report': 'stream.admin.report', added_to_collection: 'stream.added_to_collection', collection_update: 'stream.collection_update',
  moderation_warning: 'event.moderation', relationships_severance_event: 'event.relationship', annual_report: 'event.annual',
};

function NotificationEntry({ item, me }) {
  const actor = item.account;
  const actorLink = actor && <Link className="name" to={accountPath(actor)}>{displayName(actor)}</Link>;
  let key = Object.hasOwn(notificationKeys, item.type) && notificationKeys[item.type];
  if (item.type === 'poll' && item.status?.account?.id === me.id) key = 'stream.own_poll';
  const target = item.report?.target_account;
  const values = {
    name: item.type === 'relationships_severance_event' ? item.event?.target_name || actorLink || '' : actorLink || '',
    target: target ? <Link to={accountPath(target)}>{displayName(target)}</Link> : '',
    year: String(item.annual_report?.year || new Date(item.created_at).getFullYear()),
  };
  const message = key ? React.Children.toArray(tParts('old_mastodon.' + key, values)) :
    (typeof item.fallback === 'string' && item.fallback) || React.Children.toArray(tParts('old_mastodon.server_notification.summary', values));
  const notice = <>{message}
    {item.type === 'moderation_warning' && item.moderation_warning?.text && <p>{item.moderation_warning.text}</p>}
  </>;
  return item.status?.account ? <StatusEntry status={item.status} context="notifications" notice={notice} /> :
    <div className="entry entry-follow"><div className="content">{notice}</div></div>;
}

function ConversationEntry({ item }) {
  const [unread, setUnread] = useState(item.unread);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function markRead() {
    setBusy(true);
    setError('');
    try {
      await api('/api/v1/conversations/' + encodeURIComponent(item.id) + '/read', { method: 'POST' });
      setUnread(false);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  const names = (item.accounts || []).map((account, i) => <React.Fragment key={account.id}>
    {i > 0 && ', '}<Link className="name" to={accountPath(account)}>@{account.acct}</Link>
  </React.Fragment>);
  const notice = <>
    {names.length > 0 && React.Children.toArray(tParts('old_mastodon.stream.with', { names: <>{names}</> }))}
    {unread && <> <button type="button" disabled={busy} onClick={markRead}>{streamLabel('mark_read')}</button></>}
    {error && <span role="alert">{error}</span>}
  </>;
  return item.last_status?.account ? <StatusEntry status={item.last_status} context="notifications" notice={notice} /> :
    <div className="entry entry-follow"><div className="content">{notice}</div></div>;
}

async function fetchStream(kind, cursor, listId) {
  if (kind === 'trending') {
    const offset = Number(cursor) || 0;
    const { data } = await api('/api/v1/trends/statuses?limit=21&offset=' + offset);
    return { data: data.slice(0, 20), next: data.length > 20 ? String(offset + 20) : null };
  }
  const query = new URLSearchParams({ limit: '20' });
  if (cursor) query.set('max_id', cursor);
  if (kind === 'local') query.set('local', 'true');
  if (kind === 'lists') {
    const id = encodeURIComponent(listId);
    const [list, timeline] = await Promise.all([api('/api/v1/lists/' + id), api('/api/v1/timelines/list/' + id + '?' + query)]);
    return { ...timeline, title: list.data.title };
  }
  const endpoint = kind === 'local' || kind === 'federated' ? 'timelines/public' : kind;
  return api('/api/v1/' + endpoint + '?' + query);
}

function PersonalStream({ kind, me, cursor, listId }) {
  const [attempt, setAttempt] = useState(0);
  const [removed, setRemoved] = useState([]);
  const heading = React.useRef(null);
  const state = useLoad(() => fetchStream(kind, cursor, listId), attempt);
  const title = state.value?.title || streamLabel(kind);
  const context = ['local', 'federated', 'trending'].includes(kind) ? 'public' : 'home';
  useEffect(() => { document.title = title + ' - Mastodon'; heading.current?.focus(); }, [title]);
  const rows = state.value?.data.filter(item => !removed.includes(item.id));
  return <DashboardLayout me={me} active={kind} listId={listId} title={title} headingRef={heading} raw={<>
    <div className="activity-stream activity-stream-embedded" aria-label={title} role="region">
      {rows?.map(item => {
        if (kind === 'conversations') return <ConversationEntry key={item.id} item={item} />;
        if (kind === 'notifications') return <NotificationEntry key={item.id} item={item} me={me} />;
        function remove() {
          heading.current?.focus();
          setRemoved(ids => [...ids, item.id]);
        }
        return <StatusEntry key={item.id} status={item} context={context}
          onUnbookmark={kind === 'bookmarks' ? remove : undefined}
          onUnfavourite={kind === 'favourites' ? remove : undefined} />;
      })}
      {state.loading && <div role="status"><Nothing text={t('old_mastodon.loading')} /></div>}
      {state.error && <div className="entry"><div className="content" role="alert">{state.error}{' '}
        <button onClick={() => setAttempt(n => n + 1)}>{t('old_mastodon.requests.retry')}</button></div></div>}
      {rows?.length === 0 && <div role="status"><Nothing text={streamLabel(kind === 'lists' ? 'empty_list' : 'empty_' + kind)} /></div>}
    </div>
    {state.value && <Pagination base={listId ? '/lists/' + encodeURIComponent(listId) : '/' + kind} parameter={kind === 'trending' ? 'offset' : 'max_id'} maxId={cursor} next={state.value.next} />}
  </>} />;
}

function StreamRoute({ kind, me }) {
  const { listId } = useParams();
  const query = new URLSearchParams(useLocation().search);
  const cursor = kind === 'trending' ? (Math.max(0, Number.parseInt(query.get('offset'), 10) || 0) || null) : query.get('max_id');
  return <PersonalStream key={JSON.stringify([kind, cursor, listId])} listId={listId} kind={kind} cursor={cursor} me={me} />;
}

function HomePage({ me }) {
  const maxId = maxIdFrom(useLocation());
  const [posted, setPosted] = useState([]);
  const state = useLoad(() => api(`/api/v1/timelines/home?limit=20${maxId ? `&max_id=${maxId}` : ''}`), maxId);
  const timeline = state.value ? [...posted, ...state.value.data.filter(item => !posted.some(own => own.id === item.id))] : posted;
  return (
    <DashboardLayout me={me} raw={(
      <>
        <div className="activity-stream activity-stream-embedded">
          {timeline.map(status => <StatusEntry context="home" key={status.id} status={status} />)}
          {!state.value && <Nothing text={state.error || t('old_mastodon.loading')} />}
          {state.value && timeline.length === 0 && <Nothing />}
        </div>
        {state.value && <Pagination base="/" maxId={maxId} next={state.value.next} />}
      </>
    )}>
      <Composer onPosted={data => setPosted(list => [data, ...list])} />
    </DashboardLayout>
  );
}

// app/views/settings/show.html.haml: display name, bio, avatar and header.
// Saved with the API's update_credentials; the original posted to the server.
function SettingsPage({ me, onSaved }) {
  const [displayName, setDisplayName] = useState(me.display_name || '');
  const [note, setNote] = useState(me.source?.note ?? plainText(me.note));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const submit = async event => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData();
    form.append('display_name', displayName);
    form.append('note', note);
    for (const field of ['avatar', 'header']) {
      const file = element.elements[field].files[0];
      if (file) form.append(field, file);
    }
    setBusy(true); setMessage(null);
    try {
      const { data } = await api('/api/v1/accounts/update_credentials', { method: 'PATCH', body: form });
      onSaved({ ...me, ...data });
      for (const field of ['avatar', 'header']) element.elements[field].value = '';
      setMessage({ ok: true, text: 'Changes saved.' });
    } catch (failure) { setMessage({ ok: false, text: failure.message }); }
    setBusy(false);
  };
  return (
    <DashboardLayout me={me} title="Edit profile" active="settings">
      <form className="simple_form edit_account" onSubmit={submit}>
        {message && !message.ok && <p className="error_notification">{message.text}</p>}
        <div className="form-inputs">
          <div className="input string optional account_display_name">
            <label htmlFor="account_display_name">Display name</label>
            <input type="text" id="account_display_name" value={displayName} onChange={event => setDisplayName(event.target.value)} />
          </div>
          <div className="input text optional account_note">
            <label htmlFor="account_note">Note</label>
            <textarea id="account_note" value={note} onChange={event => setNote(event.target.value)} />
          </div>
          <div className="input file optional account_avatar">
            <label htmlFor="account_avatar">Avatar</label>
            <input type="file" id="account_avatar" name="avatar" accept="image/*" />
          </div>
          <div className="input file optional account_header">
            <label htmlFor="account_header">Header</label>
            <input type="file" id="account_header" name="header" accept="image/*" />
          </div>
        </div>
        <div className="form-actions">
          <input type="submit" className="btn" value="Save changes" disabled={busy} />
          {message?.ok && <span className="hint" role="status">{message.text}</span>}
        </div>
      </form>
    </DashboardLayout>
  );
}

function ProfileRoute({ kind }) {
  const { handle } = useParams();
  if (!handle.startsWith('@') || handle.length === 1) return <Navigate replace to="/" />;
  const acct = handle.slice(1);
  if (kind === 'post') return <StatusPage />;
  return kind ? <FollowPage acct={acct} kind={kind} /> : <AccountPage acct={acct} />;
}

export default function App({ me: initialMe, guestStart }) {
  const [me, setMe] = useState(initialMe);
  return (
    <HashRouter>
      <ComposeProvider me={me}><Routes>
        <Route path="/" element={me ? <HomePage me={me} /> : <Navigate replace to={guestStart} />} />
        {Object.keys(streamIcons).map(kind => <Route key={kind} path={'/' + kind} element={me ? <StreamRoute kind={kind} me={me} /> : <Navigate replace to={guestStart} />} />)}
        <Route path="/lists/:listId" element={me ? <StreamRoute kind="lists" me={me} /> : <Navigate replace to={guestStart} />} />
        <Route path="/settings" element={me ? <SettingsPage me={me} onSaved={setMe} /> : <Navigate replace to={guestStart} />} />
        <Route path="/tags/:tag" element={<TagPage />} />
        <Route path="/:handle/followers" element={<ProfileRoute kind="followers" />} />
        <Route path="/:handle/following" element={<ProfileRoute kind="following" />} />
        <Route path="/:handle/:statusId" element={<ProfileRoute kind="post" />} />
        <Route path="/statuses/:statusId" element={<StatusPage />} />
        <Route path="/:handle" element={<ProfileRoute />} />
        <Route path="*" element={<Navigate replace to="/" />} />
      </Routes></ComposeProvider>
    </HashRouter>
  );
}
