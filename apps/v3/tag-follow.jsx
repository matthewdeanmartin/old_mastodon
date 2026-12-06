import FeatureTagButton from '../adapter-backfill/feature-tag-button';
import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import api from './api';
import Icon from 'mastodon/components/icon';
import { showAlertForError } from 'mastodon/actions/alerts';
import { t } from '../adapter-i18n/intl.mjs';

export default function TagFollow({ tag }) {
  const dispatch = useDispatch();
  const [info, setInfo] = useState(null);
  const following = info?.following;
  const [busy, setBusy] = useState(false);
  const path = '/api/v1/tags/' + encodeURIComponent(tag);
  useEffect(() => {
    let mounted = true;
    api().get(path).then(({ data }) => {
      if (mounted && typeof data.following === 'boolean') setInfo(data);
    }).catch(() => {});
    return () => { mounted = false; };
  }, [path]);
  if (typeof following !== 'boolean') return null;
  const label = t(following ? 'old_mastodon.tag.unfollow' : 'old_mastodon.tag.follow');
  return <><button className='column-header__button' disabled={busy} title={label} aria-label={label} aria-pressed={following}
    onClick={async () => {
      setBusy(true);
      try { const { data } = await api().post(path + (following ? '/unfollow' : '/follow')); setInfo(data); }
      catch (error) { dispatch(showAlertForError(error)); }
      finally { setBusy(false); }
    }}><Icon id={following ? 'user-times' : 'user-plus'} /></button><FeatureTagButton name={tag} featuring={info.featuring} onChange={setInfo} /></>;
}
