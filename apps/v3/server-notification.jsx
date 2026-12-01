import React from 'react';
import ServerLink from './server-link';
export default function ServerNotification({notification}) {
  const account=notification.get('account');
  return <div className="notification notification--server-only" style={{padding:16}}>
    <p>{account.get('display_name') || account.get('acct')}: newer notification ({notification.get('type')})</p>
    <ServerLink path="/notifications" />
  </div>;
}
