import { t } from '../adapter-i18n/intl.mjs';
export function instanceUrl(path) {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v4.7:session'));
  return new URL(path === '/about/more' ? '/about' : path, session.origin).href;
}

// Suffix for links that leave this page for the user's own server.
export const serverHint = () => t('old_mastodon.server_link.hint');
