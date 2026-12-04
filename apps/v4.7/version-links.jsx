import { t } from '../adapter-i18n/intl.mjs';
import { languageError } from './locale';

// One more section of the original footer: Client settings (language, layout,
// appearance...) and the other versions; and, if the chosen language couldn't be
// loaded, the notice that says so.
export default function VersionLinks({headingClass,listClass}) {
  return <section className="pages-version-links">
    <h2 className={headingClass}>Old Mastodon</h2>
    <ul className={listClass}>
      <li><a href="../settings/?from=v4.7">{t('old_mastodon.settings.title')}</a></li>
      <li><a href="../">{t('old_mastodon.footer.other_versions')}</a></li>
      {languageError && <li><span role="status">{t('old_mastodon.language.unavailable')} <button onClick={()=>location.reload()}>{t('old_mastodon.language.retry')}</button></span></li>}
    </ul>
  </section>;
}
