import React from 'react';
import ServerLink from './server-link';
import { t } from '../adapter-i18n/intl.mjs';
import { notificationFallback } from './compatibility';
export default function ServerNotification({notification}) {
  const account=notification.get('account');
  // Server-provided text is already sanitized by the compatibility adapter.
  const fallback=notificationFallback(notification.get('id'));
  return <div className="notification notification--server-only" style={{padding:16}}>
    {fallback?.title ? <p dangerouslySetInnerHTML={{__html:fallback.title}} /> : <p>{t('old_mastodon.server_notification.summary',{name:account.get('display_name') || account.get('acct'),type:notification.get('type')})}</p>}
    {fallback?.summary && <p dangerouslySetInnerHTML={{__html:fallback.summary}} />}
    <ServerLink path="/notifications" />
  </div>;
}
