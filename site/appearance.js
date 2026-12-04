// Old Mastodon's appearance choice (Auto / Dark / Light), shared by every
// version and applied from each page's <head>, before anything is drawn.
// Mastodon keeps the theme you chose on your server, but no API exposes it, so
// this is a separate choice, kept in this browser.
//
// <html data-appearance="..."> says how the version's page changes theme:
// - "tokens"       (4.7, 5.0): Mastodon's own data-color-scheme attribute.
// - "stylesheets"  (2.9–4.3): the version's own dark and light themes, as two
//                  <link data-color-scheme-sheet="dark|light"> stylesheets.
// - "experimental" (0.1, 1.6): those never had a light theme; a made-up one.
// <html data-default-color-scheme> is the version's own default (dark for the
// old ones), used until the person chooses.
(function () {
  var KEY = 'old-mastodon:color-scheme';
  var CHOICES = ['auto', 'dark', 'light'];
  var root = document.documentElement;
  var mode = root.getAttribute('data-appearance');
  var system = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

  function stored() {
    try {
      var value = localStorage.getItem(KEY);
      return CHOICES.indexOf(value) >= 0 ? value : null;
    } catch (error) { return null; }
  }
  function choice() { return stored() || root.getAttribute('data-default-color-scheme') || 'dark'; }
  function scheme(value) { return value === 'auto' ? (system && system.matches ? 'dark' : 'light') : value; }

  function apply() {
    var current = scheme(choice());
    root.setAttribute('data-old-mastodon-scheme', current);
    if (mode === 'tokens') root.setAttribute('data-color-scheme', current);
    if (mode === 'stylesheets') {
      var sheets = document.querySelectorAll('link[data-color-scheme-sheet]');
      for (var i = 0; i < sheets.length; i += 1) sheets[i].media = sheets[i].getAttribute('data-color-scheme-sheet') === current ? 'all' : 'not all';
    }
    if (mode === 'experimental') root.classList.toggle('old-mastodon-experimental-light', current === 'light');
  }

  apply();
  if (system && system.addEventListener) system.addEventListener('change', apply);
  window.oldMastodonAppearance = {
    choices: CHOICES,
    get: choice,
    // The person's own choice, or null (each version's default applies).
    chosen: stored,
    clear: function () {
      try { localStorage.removeItem(KEY); } catch (error) { /* Nothing stored. */ }
      apply();
    },
    set: function (value) {
      if (CHOICES.indexOf(value) < 0) return;
      try { localStorage.setItem(KEY, value); } catch (error) { /* This page only. */ }
      apply();
    },
  };
}());
