import React from 'react';
import LanguageSelect from './language-select';
import { t } from '../adapter-i18n/intl.mjs';

// One compact line in the original footer: this site's own controls.
export default function VersionLinks() {
  return <p className="pages-version-links"><strong>Old Mastodon</strong>:{' '}<a href="../">{t('old_mastodon.footer.other_versions')}</a>{' · '}<a href="https://github.com/matthewdeanmartin/old_mastodon" rel="noopener noreferrer" target="_blank">{t('old_mastodon.footer.source')}</a>{' · '}<LanguageSelect compact /></p>;
}
