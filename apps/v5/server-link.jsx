import React from 'react';
import { instanceUrl } from './navigation';
import { t } from '../adapter-i18n/intl.mjs';
export default function ServerLink({href, path, children, ...props}) {
  const destination = path ? instanceUrl(path) : href;
  return <a {...props} href={destination} title={props.title ? t('old_mastodon.server_link.title',{title:props.title}) : undefined}>
    {children}{/* A link with no text of its own says where it goes; otherwise the original label stands alone. */}
    {!children && <span className="server-only-hint">{t('old_mastodon.server_link.hint')}</span>}
  </a>;
}
