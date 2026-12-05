import React from 'react';
import {catalogs,languagePreference,chooseLanguage,languageError} from './locale';
import {t} from '../adapter-i18n/intl.mjs';

// The language normally follows the browser. This is only an override.
// compact: no visible label, for the one-line footer inside the app.
export default function LanguageSelect({compact=false}) {
  const preference=languagePreference();
  const select=<select aria-label={t('old_mastodon.language.select')} defaultValue={catalogs.some(item=>item.code===preference)?preference:''} onChange={event=>chooseLanguage(event.target.value)}>
    <option value="">{t('old_mastodon.language.browser_preference')}</option>
    {catalogs.map(item=><option key={item.code} value={item.code} lang={item.label === item.code ? undefined : item.code}>{item.label}</option>)}
  </select>;
  return <span className={compact?'pages-language-select pages-language-select--compact':'pages-language-select'}>
    {compact ? select : <label>{t('old_mastodon.language.label')} {select}</label>}
    {languageError && <span role="status"> {t('old_mastodon.language.unavailable')} <button onClick={()=>location.reload()}>{t('old_mastodon.language.retry')}</button></span>}
  </span>;
}
