import React from 'react';
import { connect } from 'react-redux';
import { makeGetStatus } from 'mastodon/selectors';
import { CHANGE_QUOTE, CHANGE_QUOTE_POLICY } from './compose-quote.mjs';
import { serverFeatures } from './server-features.mjs';
import { QUOTE_POLICIES } from './quotes.mjs';
import { t } from '../adapter-i18n/intl.mjs';

function QuoteControls({ compose, preview, dispatch }) {
  if (!serverFeatures().quotes || compose.get('id')) return null;
  const target = compose.get('quote_target');
  const restricted = ['private', 'direct'].includes(compose.get('privacy'));
  return <>
    {target && <div className='reply-indicator'>
      <strong>{t('old_mastodon.quote.by', { name: target.get('acct') })}</strong>
      <button type='button' className='text-icon-button' onClick={() => dispatch({ type: CHANGE_QUOTE, target: null })}>{t('old_mastodon.quote.cancel')}</button>
      {preview && (preview.get('spoiler_text') ? <p>{preview.get('spoiler_text')}</p> :
        <div className='reply-indicator__content translate' dangerouslySetInnerHTML={{ __html: preview.get('contentHtml') }} />)}
    </div>}
    <label className='classic-quote-policy'>{t('old_mastodon.quote.policy')}{' '}
      <select disabled={restricted} value={restricted ? 'nobody' : compose.get('quote_policy') || serverFeatures().defaultQuotePolicy}
        onChange={event => dispatch({ type: CHANGE_QUOTE_POLICY, policy: event.target.value })}>
        {QUOTE_POLICIES.map(policy => <option key={policy} value={policy}>{t('old_mastodon.quote.' + policy)}</option>)}
      </select>
    </label>
  </>;
}
const makeMapState = () => {
  const select = makeGetStatus();
  return state => {
    const compose = state.get('compose');
    const id = compose.getIn(['quote_target', 'id']);
    const status = id && select(state, { id, contextType: 'home' });
    const warned = status && (status.get('filtered') === true || status.get('matched_filters'));
    return { compose, preview: warned ? null : status };
  };
};

export default connect(makeMapState)(QuoteControls);
