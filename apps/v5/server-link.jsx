import React from 'react';
import { instanceUrl } from './navigation';
import { t } from '../adapter-i18n/intl.mjs';
export default function ServerLink({href, path, children, ...props}) {
  const destination = path ? instanceUrl(path) : href;
  return <a {...props} href={destination} title={props.title ? t('old_mastodon.server_link.title',{title:props.title}) : undefined}>
    {children}<span className="server-only-hint">{children && ' — '}{t('old_mastodon.server_link.hint')}</span>
  </a>;
}
