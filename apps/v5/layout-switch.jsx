import React from 'react';
import { settingsKey } from './settings';
import { t } from '../adapter-i18n/intl.mjs';

// Local layout choice for this browser; the server's own setting is not used.
export default function LayoutSwitch() {
  const read=()=>{try {return JSON.parse(localStorage.getItem(settingsKey()) || '{}');} catch {return {};}};
  // Mastodon 5.0 starts in single-column mode unless the user chooses otherwise.
  const advanced=read().pagesAdvancedLayout === true;
  const toggle=()=>{
    localStorage.setItem(settingsKey(),JSON.stringify({...read(),pagesAdvancedLayout:!advanced}));
    location.reload();
  };
  return <button type="button" className="pages-link-button" title={t('old_mastodon.layout.this_browser_only')} onClick={toggle}>
    {advanced ? t('old_mastodon.layout.switch_to_single') : t('old_mastodon.layout.switch_to_multi')}
  </button>;
}
