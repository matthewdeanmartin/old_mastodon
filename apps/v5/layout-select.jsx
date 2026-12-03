// Layout on the sign-in screen: Single column / Advanced (multi-column).
// Remembered for every version (../adapter-layout/layout.mjs); the footer switch
// still changes it per version afterwards.
import React, { useState } from 'react';
import { t } from '../adapter-i18n/intl.mjs';
import { LAYOUTS, chooseLayout, layoutChoice } from '../adapter-layout/layout.mjs';

export default function LayoutSelect({ versionDefault }) {
  const [value, setValue] = useState(layoutChoice() || versionDefault);
  const choose = event => { chooseLayout(event.target.value); setValue(event.target.value); };
  return <label className="old-mastodon-appearance old-mastodon-layout">{t('old_mastodon.layout.label')} <select value={value} onChange={choose}>
    {LAYOUTS.map(layout => <option key={layout} value={layout}>{t(`old_mastodon.layout.${layout}`)}</option>)}
  </select></label>;
}
