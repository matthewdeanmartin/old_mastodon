import React from 'react';
import { instanceUrl } from './navigation';
export default function ServerLink({href, path, children, ...props}) {
  const destination = path ? instanceUrl(path) : href;
  return <a {...props} href={destination} title={props.title ? props.title + ' — Visit your server for that' : undefined}>
    {children}<span className="server-only-hint">{children && ' — '}Visit your server for that</span>
  </a>;
}
