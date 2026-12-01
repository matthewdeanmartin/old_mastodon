import React from 'react';
import { settingsKey } from './settings';
import { t } from '../adapter-i18n/intl.mjs';

export default function LayoutSwitch() {
  const read=()=>{try {return JSON.parse(localStorage.getItem(settingsKey()) || '{}');} catch {return {};}};
  const advanced=read().pagesAdvancedLayout !== false;
  const toggle=()=>{
    localStorage.setItem(settingsKey(),JSON.stringify({...read(),pagesAdvancedLayout:!advanced}));
    location.reload();
  };
  return <p className="pages-layout-switch">
    {advanced ? t('old_mastodon.layout.current_multi') : t('old_mastodon.layout.current_single')}{' '}
    <button className="text-btn" onClick={toggle}>{advanced ? t('old_mastodon.layout.switch_to_single') : t('old_mastodon.layout.switch_to_multi')}</button>
    <br/><small>{t('old_mastodon.layout.server_setting_note')}</small>
  </p>;
}
