import React from 'react';
import {catalogs,languagePreference,chooseLanguage,languageError} from './locale';
import {t} from '../adapter-i18n/intl.mjs';

export default function LanguageSelect() {
  const preference=languagePreference();
  return <span className="pages-language-select">
    <label>{t('old_mastodon.language.label')} <select aria-label={t('old_mastodon.language.select')} defaultValue={catalogs.some(item=>item.code===preference)?preference:''} onChange={event=>chooseLanguage(event.target.value)}>
      <option value="">{t('old_mastodon.language.browser_preference')}</option>
      {catalogs.map(item=><option key={item.code} value={item.code} lang={item.code}>{item.label} ({item.code})</option>)}
    </select></label>
    {languageError && <span role="status"> {t('old_mastodon.language.unavailable')} <button onClick={()=>location.reload()}>{t('old_mastodon.language.retry')}</button></span>}
  </span>;
}
