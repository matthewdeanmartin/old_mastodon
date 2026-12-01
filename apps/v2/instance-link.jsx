import React from 'react';
export function instanceOrigin() {
  return JSON.parse(sessionStorage.getItem('old-mastodon:v2:session') || '{}').origin || 'https://mastodon.social';
}
export function Link({ to, children, ...props }) {
  return <a {...props} href={instanceOrigin() + to}>{children}</a>;
}
