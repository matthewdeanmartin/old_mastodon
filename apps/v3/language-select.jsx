import React from 'react';
import {catalogs,languagePreference,chooseLanguage,languageError} from './locale';

export default function LanguageSelect() {
  const preference=languagePreference();
  return <span className="pages-language-select">
    <label>Language <select aria-label="Interface language" defaultValue={catalogs.some(item=>item.code===preference)?preference:''} onChange={event=>chooseLanguage(event.target.value)}>
      <option value="">Browser preference</option>
      {catalogs.map(item=><option key={item.code} value={item.code} lang={item.code}>{item.label} ({item.code})</option>)}
    </select></label>
    {languageError && <span role="status"> Language file unavailable; showing English. <button onClick={()=>location.reload()}>Retry</button></span>}
  </span>;
}
