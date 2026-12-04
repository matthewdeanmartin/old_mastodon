import React from 'react';
import { t } from '../adapter-i18n/intl.mjs';
import { languageError } from './locale';

// One compact line in the original footer: Client settings (language, layout,
// appearance...) and the other versions; and, if the chosen language couldn't be
// loaded, the notice that says so.
export default function VersionLinks() {
  return <p className="pages-version-links"><strong>Old Mastodon</strong>:{' '}<a href="../settings/?from=v4.3">{t('old_mastodon.settings.title')}</a>{' · '}<a href="../">{t('old_mastodon.footer.other_versions')}</a>{languageError && <span role="status"> {t('old_mastodon.language.unavailable')} <button onClick={()=>location.reload()}>{t('old_mastodon.language.retry')}</button></span>}</p>;
}
