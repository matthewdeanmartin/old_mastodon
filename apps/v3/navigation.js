export function instanceUrl(path) {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v3:session'));
  return new URL(path === '/about/more' ? '/about' : path, session.origin).href;
}
