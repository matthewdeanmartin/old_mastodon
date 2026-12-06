import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Link, NavLink, Redirect } from 'react-router-dom';
import api, { getLinks } from 'mastodon/api';
import { me } from 'mastodon/initial_state';
import Account from 'mastodon/containers/account_container';
import { importFetchedAccounts } from 'mastodon/actions/importer';
import { fetchRelationships } from 'mastodon/actions/accounts';
import { t } from '../adapter-i18n/intl.mjs';

// Each widget is optional. Keep its response scoped to the mounted profile.
function useProfileResource(path, paginated = false) {
  const [result, setResult] = useState({});
  const [page, setPage] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const url = page && page.root === path ? page.url : path;
  useEffect(() => {
    if (!url) return;
    let current = true;
    api().get(url).then(response => {
      if (!current) return;
      const next = paginated && getLinks(response).refs.find(link => link.rel === 'next')?.uri;
      setResult(previous => {
        const data = paginated && url !== path && previous.path === path
          ? [...new Map([...previous.data, ...response.data].map(account => [account.id, account])).values()]
          : response.data;
        return { path, data, next, url };
      });
    }).catch(error => {
      if (current) setResult(previous => ({ ...(previous.path === path ? previous : {}), path, url, error }));
    });
    return () => { current = false; };
  }, [path, url, attempt, paginated]);
  const active = result.path === path ? result : {};
  return {
    ...active,
    retry: () => setAttempt(value => value + 1),
    loadMore: active.next && active.url === url ? () => setPage({ root: path, url: active.next }) : null,
  };
}

export function FamiliarFollowers({ id }) {
  const { data: rows } = useProfileResource(me && me !== id && '/api/v1/accounts/familiar_followers?id[]=' + encodeURIComponent(id));
  const people = rows?.find(group => group.id === id)?.accounts;
  if (!people?.length) return null;
  const link = person => <Link to={'/@' + person.acct}><bdi>{person.display_name || person.acct}</bdi></Link>;
  const suffix = people.length === 1 ? 'one' : people.length === 2 ? 'two' : 'many';
  const summary = t('old_mastodon.profile.familiar_' + suffix, {
    name1: people[0].display_name || people[0].acct,
    name2: people[1]?.display_name || people[1]?.acct,
    othersCount: people.length - 2,
  });
  return <details className='account__header__content classic-profile-context'>
    <summary>{summary}</summary>
    {people.map(person => <div key={person.id}>{link(person)}</div>)}
  </details>;
}

export function TagLinks({ acct, names }) {
  if (!names?.length) return null;
  return <div className='account__header__content classic-profile-context' aria-label={t('old_mastodon.profile.tags')} role='group'>
    {names.map(name => <React.Fragment key={name}><Link rel='tag' to={'/@' + acct + '/tagged/' + encodeURIComponent(name)}>#{name}</Link>{' '}</React.Fragment>)}
  </div>;
}

export function ProfileTags({ account }) {
  const { data: rows } = useProfileResource('/api/v1/accounts/' + account.get('id') + '/featured_tags');
  return <TagLinks acct={account.get('acct')} names={rows?.map(tag => tag.name)} />;
}

export function ProfileTabs({ account, featured, children }) {
  const dispatch = useDispatch();
  const base = '/api/v1/accounts/' + account.get('id');
  const advertised = account.get('show_featured');
  // Timeline and notification embeds may omit the owner's display preference.
  // Consult the profile itself before probing legacy servers for endorsements.
  const { data: fullAccount, error: profileError, retry: retryProfile } = useProfileResource(advertised == null && base);
  const visible = advertised ?? fullAccount?.show_featured;
  const legacy = !!fullAccount && visible == null;
  const path = (legacy || (featured && visible === true)) && base + '/endorsements';
  const { data: rows, error: listError, retry: retryList, loadMore } = useProfileResource(path, true);
  const error = profileError || listError;
  const retry = profileError ? retryProfile : retryList;
  useEffect(() => {
    if (!featured || !rows?.length) return;
    dispatch(importFetchedAccounts(rows));
    if (me) dispatch(fetchRelationships(rows.map(person => person.id)));
  }, [dispatch, featured, rows]);
  if (featured && visible === false) return <Redirect to={'/@' + account.get('acct')} />;
  let list;
  if (featured) {
    list = <>
      {rows?.map(person => <Account key={person.id} id={person.id} />)}
      {error && error.response?.status !== 404 ?
        <div role='alert' className='empty-column-indicator'><span>{error.message}</span><button className='text-btn' onClick={retry}>{t('old_mastodon.requests.retry')}</button></div> :
        !rows?.length && <div role='status' className='empty-column-indicator'>{rows || error ? t('old_mastodon.profile.empty') : t('old_mastodon.loading')}</div>}
      {!error && loadMore && <button type='button' className='load-more' onClick={loadMore}>{t('old_mastodon.requests.more')}</button>}
    </>;
  }
  return <>
    <div className='account__section-headline'>
      {children}
      {(visible === true || (visible !== false && (rows?.length > 0 || featured))) &&
        <NavLink exact to={'/@' + account.get('acct') + '/featured'}>{t('old_mastodon.profile.featured')}</NavLink>}
    </div>
    {list}
  </>;
}
