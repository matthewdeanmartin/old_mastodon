export function instanceUrl(path) {
  const session=JSON.parse(sessionStorage.getItem('old-mastodon:v1:session'));
  return new URL(path, session.origin).href;
}
