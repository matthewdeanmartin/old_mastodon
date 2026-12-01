import React from 'react';
import { settingsKey } from './settings';

export default function LayoutSwitch() {
  const read=()=>{try {return JSON.parse(localStorage.getItem(settingsKey()) || '{}');} catch {return {};}};
  const advanced=read().pagesAdvancedLayout !== false;
  const toggle=()=>{
    localStorage.setItem(settingsKey(),JSON.stringify({...read(),pagesAdvancedLayout:!advanced}));
    location.reload();
  };
  return <p className="pages-layout-switch">
    Layout on this device: {advanced ? 'Multi-column' : 'Single column'}.{' '}
    <button className="text-btn" onClick={toggle}>{advanced ? 'Switch to single column' : 'Switch to multi-column'}</button>
    <br/><small>This is separate from your server’s web interface setting.</small>
  </p>;
}
