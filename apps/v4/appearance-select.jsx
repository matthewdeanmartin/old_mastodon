// Appearance: Auto / Dark / Light, on the sign-in screen. site/appearance.js
// applies and remembers it (for every version, in this browser).
import React, { useState } from 'react';
import { t } from '../adapter-i18n/intl.mjs';

// `experimentalVersion`: set for versions that never had a light mode, to say so.
export default function AppearanceSelect({ experimentalVersion }) {
  const appearance = typeof window === 'undefined' ? undefined : window.oldMastodonAppearance;
  const [value, setValue] = useState(appearance ? appearance.get() : 'auto');
  if (!appearance) return null;
  const choose = event => { appearance.set(event.target.value); setValue(event.target.value); };
  return <>
    <label className="old-mastodon-appearance">{t('old_mastodon.appearance.label')} <select value={value} onChange={choose}>
      {appearance.choices.map(choice => <option key={choice} value={choice}>{t(`old_mastodon.appearance.${choice}`)}</option>)}
    </select></label>
    {experimentalVersion && <p className="old-mastodon-experimental" role="note">{t('old_mastodon.appearance.experimental', { version: experimentalVersion })}</p>}
  </>;
}
