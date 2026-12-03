import LanguageSelect from './language-select';
import LayoutSwitch from './layout-switch';
import { t } from '../adapter-i18n/intl.mjs';

// This site's own controls, styled as one more section of the original footer.
export default function VersionLinks({headingClass,listClass}) {
  return <section className="pages-version-links">
    <h2 className={headingClass}>Old Mastodon</h2>
    <ul className={listClass}>
      <li><a href="../">{t('old_mastodon.footer.other_versions')}</a></li>
      <li><LayoutSwitch /></li>
      <li><LanguageSelect compact /></li>
    </ul>
  </section>;
}
