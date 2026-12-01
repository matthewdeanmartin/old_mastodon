import { logout } from './session';
export function instanceUrl(path) {
  const session = JSON.parse(sessionStorage.getItem('old-mastodon:v2:session'));
  return new URL(path === '/about/more' ? '/about' : path, session.origin).href;
}
export function installLogout() {
  document.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link && new URL(link.href,location.href).pathname === '/auth/sign_out') {
      event.preventDefault(); event.stopImmediatePropagation(); logout();
    }
  },true);
}
