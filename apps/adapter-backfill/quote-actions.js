import api from 'mastodon/api';
import { importFetchedStatus } from 'mastodon/actions/importer';
import { ensureComposeIsVisible } from 'mastodon/actions/compose';
import { openModal } from 'mastodon/actions/modal';
import { showAlert, showAlertForError } from 'mastodon/actions/alerts';
import { t } from '../adapter-i18n/intl.mjs';
import { serverFeatures } from './server-features.mjs';
import { quotePermission } from './quotes.mjs';
import { CHANGE_QUOTE } from './compose-quote.mjs';

function beginQuote(status, history) {
  return (dispatch, getState) => {
    const compose = getState().get('compose');
    const conflict = compose.get('id') ? 'edit' : compose.get('poll') ? 'poll' :
      compose.get('media_attachments').size || compose.get('pending_media_attachments') ? 'upload' :
      compose.get('privacy') === 'direct' ? 'direct' : null;
    if (conflict) return dispatch(showAlert(undefined, t('old_mastodon.quote.conflict_' + conflict)));
    dispatch({ type: CHANGE_QUOTE, target: status });
    ensureComposeIsVisible(getState, history);
  };
}

export function quoteMenu(status, me, dispatch, history) {
  if (!me || !serverFeatures().quotes) return [];
  const items = [];
  const permission = quotePermission(status, me, true);
  if (permission === 'quote' || permission === 'request') {
    items.push({ text: t(permission === 'request' ? 'old_mastodon.quote.request' : 'old_mastodon.quote.action'), action: () => dispatch(beginQuote(status, history)) });
  }
  const quote = status.get('quote');
  if (quote?.get('state') === 'accepted' && quote.get('quoted_account_id') === me) {
    const target = quote.get('quoted_status_id');
    items.push({ text: t('old_mastodon.quote.remove', { name: status.getIn(['account','acct']) }), action: () =>
      dispatch(openModal('CONFIRM', {
        message: t('old_mastodon.quote.confirm_remove'), confirm: t('old_mastodon.quote.remove_button'),
        onConfirm: () => dispatch((dispatch, getState) => api(getState).post('/api/v1/statuses/' + target + '/quotes/' + status.get('id') + '/revoke')
          .then(({ data }) => dispatch(importFetchedStatus(data))).catch(error => dispatch(showAlertForError(error)))),
      })) });
  }
  return items;
}
