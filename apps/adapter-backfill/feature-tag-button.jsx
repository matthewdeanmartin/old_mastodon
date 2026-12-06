import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import api from 'mastodon/api';
import Icon from 'mastodon/components/icon';
import { showAlertForError } from 'mastodon/actions/alerts';
import { t } from '../adapter-i18n/intl.mjs';

export default function FeatureTagButton({ name, featuring, onChange }) {
  const dispatch = useDispatch();
  const [busy, setBusy] = useState(false);
  if (typeof featuring !== 'boolean') return null;
  const label = t(featuring ? 'old_mastodon.profile.unfeature_tag' : 'old_mastodon.profile.feature_tag');
  const toggle = async () => {
    setBusy(true);
    try {
      const { data } = await api().post('/api/v1/tags/' + encodeURIComponent(name) + (featuring ? '/unfeature' : '/feature'));
      onChange(data);
    } catch (error) {
      dispatch(showAlertForError(error));
    } finally {
      setBusy(false);
    }
  };
  return <button type='button' className='column-header__button' title={label} aria-label={label} aria-pressed={featuring} disabled={busy} onClick={toggle}>
    <Icon id={featuring ? 'star' : 'star-o'} fixedWidth />
  </button>;
}
