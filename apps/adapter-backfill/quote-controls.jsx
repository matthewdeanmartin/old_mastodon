import React from 'react';
import { connect } from 'react-redux';
import IconButton from 'mastodon/components/icon_button';
import { openModal } from 'mastodon/actions/modal';
import { makeGetStatus } from 'mastodon/selectors';
import { CHANGE_QUOTE, CHANGE_QUOTE_POLICY } from './compose-quote.mjs';
import { serverFeatures } from './server-features.mjs';
import { QUOTE_POLICIES } from './quotes.mjs';
import { t } from '../adapter-i18n/intl.mjs';

function QuotePreview({ compose, preview, dispatch }) {
  if (!serverFeatures().quotes || compose.get('id')) return null;
  const target = compose.get('quote_target');
  if (!target) return null;
  return <div className='reply-indicator classic-quote-preview'>
    <strong>{t('old_mastodon.quote.by', { name: target.get('acct') })}</strong>
    <button type='button' className='text-icon-button' onClick={() => dispatch({ type: CHANGE_QUOTE, target: null })}>{t('old_mastodon.quote.cancel')}</button>
    {preview && (preview.get('spoiler_text') ? <p>{preview.get('spoiler_text')}</p> :
      <div className='reply-indicator__content translate' dangerouslySetInnerHTML={{ __html: preview.get('contentHtml') }} />)}
  </div>;
}

export const QuotePolicyButton = connect(state => ({
  editing: !!state.getIn(['compose', 'id']),
  restricted: ['private', 'direct'].includes(state.getIn(['compose', 'privacy'])),
  policy: state.getIn(['compose', 'quote_policy']) || serverFeatures().defaultQuotePolicy,
  available: serverFeatures().quotes,
}))(function QuotePolicyButton({ editing, restricted, policy, available, dispatch }) {
  if (!available || editing) return null;
  const current = restricted ? 'nobody' : policy;
  const title = t('old_mastodon.quote.policy');
  function choosePolicy() {
    let selected = current;
    dispatch(openModal('CONFIRM', {
      message: <fieldset className='classic-quote-policy'>
        <legend>{title}</legend>
        {QUOTE_POLICIES.map(value => <div key={value}><label>
          <input type='radio' name='quote_policy' value={value} defaultChecked={value === current}
            onChange={() => { selected = value; }} /> {t('old_mastodon.quote.' + value)}
        </label></div>)}
      </fieldset>,
      confirm: t('old_mastodon.compose.save'),
      onConfirm: () => dispatch({ type: CHANGE_QUOTE_POLICY, policy: selected }),
    }));
  }
  return <IconButton icon='quote-right' size={18} style={{ height: null, lineHeight: '27px' }} inverted disabled={restricted}
    title={title + ' (' + t('old_mastodon.quote.' + current) + ')'} onClick={choosePolicy} />;
});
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

export default connect(makeMapState)(QuotePreview);
