// Every version signs in through this page, so a Mastodon server only needs to
// know one address for this site. It hands the server's answer to the version
// that started the sign-in (see apps/adapter-auth/signin.mjs), and only to a
// page of this site; otherwise it goes to the landing page and drops the answer.
(function () {
  var site = new URL('../', location.href);
  var target = null;
  try {
    var pending = JSON.parse(sessionStorage.getItem('old-mastodon:oauth'));
    var back = new URL(pending.returnTo);
    if (back.origin === location.origin && back.pathname.indexOf(site.pathname) === 0) target = back.origin + back.pathname;
  } catch (error) { /* No sign-in in progress in this tab. */ }
  location.replace(target ? target + location.search : site.href);
}());
