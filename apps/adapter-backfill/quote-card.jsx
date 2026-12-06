import React from 'react';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import { makeGetStatus } from 'mastodon/selectors';
import Bundle from 'mastodon/features/ui/components/bundle';
import { t } from '../adapter-i18n/intl.mjs';

// Resolve the nested card after Status itself has initialized.
const loadStatus = () => import('mastodon/containers/status_container');

const makeMapState = () => {
  const select = makeGetStatus();
  return (state, { quote, contextType }) => {
    const id = quote.get('quoted_status_id');
    return { id, available: !!id && !!select(state, { id, contextType }) };
  };
};

function QuoteCard({ id, available, quote, nested, contextType }) {
  const message = quote.get('message');
  if (message || quote.get('state') !== 'accepted') {
    return <p className='status__content__text'>{t(message || 'old_mastodon.quote.unavailable', quote.get('values')?.toJS())}</p>;
  }
  if (nested && id) return <Link className='status__relative-time' to={'/statuses/' + id}>{t('old_mastodon.quote.open')}</Link>;
  if (!available) return <p className='status__content__text'>{t('old_mastodon.quote.unavailable')}</p>;
  return <blockquote className='classic-quote-card' aria-label={t('old_mastodon.quote.label')}>
    <Bundle fetchComponent={loadStatus}>{Status => <Status id={id} contextType={contextType} insideQuote muted />}</Bundle>
  </blockquote>;
}

export default connect(makeMapState)(QuoteCard);
