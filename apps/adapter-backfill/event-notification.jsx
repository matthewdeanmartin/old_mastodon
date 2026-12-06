import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from 'mastodon/api';
import Icon from 'mastodon/components/icon';
import { t } from '../adapter-i18n/intl.mjs';

function AnnualReport({ year }) {
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api().get('/api/v1/annual_reports/' + encodeURIComponent(year));
      const item = data.annual_reports?.find(item => String(item.year) === String(year));
      if (!item?.data) throw new Error(t('old_mastodon.quote.unavailable'));
      setReport(item.data);
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  const tag = report?.top_hashtags?.[0]?.name;
  const post = report?.top_statuses?.by_favourites;
  return <>
    <p>{t('old_mastodon.event.annual', { year: String(year) })}</p>
    {report ? <div role='status'>
      <p>{(report.time_series || []).reduce((total, month) => total + month.statuses, 0)} {t('old_mastodon.event.posts')}</p>
      {tag && <p>{t('old_mastodon.event.hashtag')}{' '}<Link to={'/tags/' + encodeURIComponent(tag)}>#{tag}</Link></p>}
      {post && <Link to={'/statuses/' + post}>{t('old_mastodon.event.highlight')}</Link>}
    </div> : <button className='text-btn' disabled={busy} onClick={load}>{t('old_mastodon.event.report')}</button>}
    {error && <p role='alert'>{error}</p>}
  </>;
}

export default function EventNotification({ notification, instanceUrl, unread }) {
  const type = notification.get('type');
  let content, icon;
  if (type === 'annual_report') {
    const year = notification.getIn(['annual_report','year']);
    if (!year) return null;
    icon = 'calendar';
    content = <AnnualReport key={year} year={year} />;
  } else if (type === 'moderation_warning') {
    const warning = notification.get('moderation_warning');
    const action = warning?.get('action');
    const known = ['none','disable','mark_statuses_as_sensitive','delete_statuses','sensitive','silence','suspend'];
    icon = 'warning';
    content = <>
      <p>{t(known.includes(action) ? 'old_mastodon.event.warning_' + action : 'old_mastodon.event.moderation')}</p>
      {warning?.get('text') && <p>{warning.get('text')}</p>}
      {warning?.get('id') && <a href={instanceUrl('/disputes/strikes/' + encodeURIComponent(warning.get('id')))}>{t('old_mastodon.event.learn')}</a>}
    </>;
  } else {
    const event = notification.get('event');
    const kind = event?.get('type');
    const target = event?.get('target_name') || notification.getIn(['account','acct']);
    const known = ['account_suspension','domain_block','user_domain_block'];
    icon = 'chain-broken';
    content = <>
      <p>{t(known.includes(kind) ? 'old_mastodon.event.' + kind : 'old_mastodon.event.relationship', {
        from: new URL(instanceUrl('/')).host, target, name: target,
        followersCount: event?.get('followers_count') || 0, followingCount: event?.get('following_count') || 0,
      })}</p>
      <a href={instanceUrl('/severed_relationships')}>{t('old_mastodon.event.learn')}</a>
    </>;
  }
  return <div className={'notification notification-update focusable' + (unread ? ' unread' : '')} tabIndex={0}>
    <div className='notification__message'>
      <div className='notification__favourite-icon-wrapper'><Icon id={icon} fixedWidth /></div>
      {content}
    </div>
  </div>;
}
