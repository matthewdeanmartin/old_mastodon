import React from 'react';
import { useDispatch } from 'react-redux';
import { translateStatus, undoStatusTranslation } from 'mastodon/actions/statuses';
import { serverFeatures } from '../adapter-backfill/server-features.mjs';
import { t } from '../adapter-i18n/intl.mjs';

export default function TranslateButton({ status }) {
  const dispatch = useDispatch();
  const translation = status.get('translation');
  const lang = status.get('language');
  if (!serverFeatures().translation || !lang || lang === document.documentElement.lang ||
      !['public', 'unlisted'].includes(status.get('visibility')) || !status.get('content')) return null;
  return <div>
    {translation && <span>{t('old_mastodon.status.translated', { lang: translation.get('detected_source_language') || lang, provider: translation.get('provider') || '' })} </span>}
    <button className='status__content__spoiler-link' onClick={event => {
      event.stopPropagation();
      dispatch((translation ? undoStatusTranslation : translateStatus)(status.get('id')));
    }}>{t(translation ? 'old_mastodon.status.original' : 'old_mastodon.status.translate')}</button>
  </div>;
}
