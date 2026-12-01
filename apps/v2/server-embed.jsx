import React from 'react';
import ServerLink from './server-link';
import { t } from '../adapter-i18n/intl.mjs';
export default function ServerEmbed({onClose}) {
  return <div className="modal-root__modal embed-modal">
    <h4>{t('old_mastodon.embed.title')}</h4>
    <div className="embed-modal__container">
      <p>{t('old_mastodon.embed.body')}</p>
      <p><ServerLink path="/" /></p>
      <button className="button" onClick={onClose}>{t('old_mastodon.embed.close')}</button>
    </div>
  </div>;
}
