# Security

## Reporting

Please report vulnerabilities privately through GitHub's
[security advisories](https://github.com/matthewdeanmartin/old_mastodon/security/advisories/new)
for this repository, not in a public issue. Vulnerabilities in Mastodon itself
belong with [the Mastodon project](https://github.com/mastodon/mastodon/security).

## How this site is exposed

Old Mastodon is static HTML and JavaScript. It has no application server and
sends your access token only to your signed-in Mastodon server. The token is
stored in your browser. Almost all Mastodon security
fixes are server-side (federation, authentication, SSRF, admin), so they protect
you through **your server being up to date**, whichever interface you use here.

## Backported fixes

Reviewed on 2026-12-02 against Mastodon's changelogs (2.5–5.0) and release
notes (1.6.1–2.4). Only fixes in the web interface's own code apply here. v4.3
(4.3.23) and v5 (5.0.0) already contain every relevant fix; v4.7 (4.7.7) has
all but one, backported below.

| Fix | Upstream | Applies to | Change here |
|---|---|---|---|
| Replies that point at each other hung the thread view (a malicious server could freeze the tab) | #17041, 3.4 | v2 | Ported the upstream fix. |
| Emoji replacement scanned raw HTML, so crafted markup could end up inside an attribute (XSS risk) | #20640, 3.5/4.0 | v1, v2 | Emoji output is sanitized again with DOMPurify. |
| A custom emoji whose animated image fails to load was re-requested endlessly (a server could make tabs flood it) | #40884, 5.0.0 | v4.7 | Ported the upstream fix. |
| Link-preview embed code could carry script (XSS) | CVE-2023-36459, fixed on servers | v1–v4 | Embed HTML is reduced to a plain `https` iframe before display, even if a server sends it unsanitized. |

Regression tests for the thread and embed fixes: `tests/e2e/security.spec.cjs`
(both fail without the fix). The emoji change is covered by the existing v1/v2
emoji tests continuing to pass.

## Dependencies

Policy: fix known vulnerabilities in code that reaches the browser, only within
the version ranges each release already declares. No major upgrades.

- **v0, v1–v4** (shared `package.json`): `npm audit` reports no vulnerabilities. The
  old libraries are already on the last release of their major versions.
- **v4.3**: on 2026-12-02 `yarn up -R` moved axios (1.7.7 → 1.22.0), immutable
  (4.3.8 → 4.3.9), path-to-regexp (1.8.0 → 1.9.0), @babel/runtime (→ 7.29.17)
  and ws (→ 6.2.7 / 7.5.14 / 8.23.1) to the newest versions their ranges allow.
  Only `apps/v4.3/yarn.lock` changed; `upstream/v4.3` keeps Mastodon's original.
  What remains in the browser bundle: one `@babel/runtime@7.0.0` pinned exactly by
  react-swipeable-views (a regular-expression helper it does not use). The many
  other advisories are in 4.3's Webpack toolchain, which this project never runs.
- **v4.7** (4.7.7): 4.7.7 pins axios to exactly `1.19.0`, which has twelve
  advisories fixed in 1.20.0. On 2026-12-02 the pin in `apps/v4.7/package.json`
  was moved to `1.21.1` (the version 5.0.0 ships; 1.22.0 is still inside Yarn's
  new-release quarantine). After that, none of the packages in its browser bundle
  has a known advisory; core-js 2 and intersection-observer are flagged only as
  deprecated.
- **v5** (5.0.0): none of the 123 packages in its browser bundle has a known
  advisory; the workspace's 22 advisories are all in build tooling.

To check what reaches the browser, build with `OLD_MASTODON_METAFILE=1` and
compare `dist/v4.3/meta.json` (or `dist/v4.7/packages.json`, `dist/v5/packages.json`) with
`yarn npm audit --environment production --recursive --json` in that workspace.

## Hardening already in place

- Every version treats server data as untrusted, since people can sign in to any
  server. All API and streaming responses pass through one sanitizer
  (`apps/adapter-safety/server-data.mjs`): post, bio and profile-field HTML is
  cleaned with DOMPurify, link-card embed code is reduced to plain `https`
  iframes, and link and image addresses must be `http(s)`. Added 2026-12-03
  after the new hostile-content test found that a hostile server could run
  script in v4.3 through a bio or profile field (v4.3–v5 relied on the server to
  sanitize). `tests/e2e/hostile-content.spec.cjs` checks all eight versions.
- One sign-in serves every version (`apps/adapter-auth/signin.mjs`). With "Stay
  signed in on this browser" (the default) the token is kept in localStorage until
  sign-out, as Mastodon's own website keeps you logged in; unticked, it lasts for
  the tab. Signing out revokes the token on the server and clears it everywhere.
  The sign-in callback page (`signed-in/`) only forwards to pages of this site
  and sends no referrer.
- The access token is sent only to the signed-in server, never in URLs; the
  streaming connection uses the WebSocket protocol header, as Mastodon requires.
- Sign-in uses OAuth with PKCE and a state check. The sign-in code is the same
  in every version (enforced by `tests/unit/session-parity.test.mjs`), and
  `tests/e2e/oauth-edge-cases.spec.cjs` and `token-containment.spec.cjs` check
  each version.
- The private `/api/web/*` endpoints (settings, embeds, push) are never called.
  Push notifications use the public `/api/v1/push/subscription` with the
  `push` scope, asked for only when the person ticks the box at sign-in. The
  site's one service worker (`push-sw.js`) only shows notifications, as plain
  text, and opens this site; it handles no requests and holds no token.
- Referrer policy is `strict-origin-when-cross-origin`: other sites see only the
  site's origin, never paths or sign-in codes.

## Known limits

- The dependency versions bundled into each old interface are pinned and are
  not routinely upgraded; `npm audit` covers the shared toolchain.

## Content Security Policy

The build adds an enforcing CSP meta tag to the picker, settings, OAuth callback
and every client version. Scripts must come from the site's origin. Inline
scripts, JavaScript `eval`, plugins, injected base URLs and native form
submissions are blocked. The settings page can fetch the site's hosted config
and contact a selected Mastodon server over HTTPS (or loopback HTTP) when a
user turns off push notifications. The picker and callback block API requests.

Client pages allow HTTPS and WSS to reach user-selected Mastodon servers and
their streaming hosts. HTTP and WS connections are limited to `localhost` and
`127.0.0.1` for local servers. HTTPS images, media and iframes support remote
attachments and embeds. The clients allow inline styles for legacy layouts, and
versions with image OCR allow blob workers and WebAssembly compilation.

The policy limits which code can execute in the page. The broad connection
permissions mean that JavaScript already running on the site could send data
to other HTTPS hosts. A self-host that controls its HTTP headers can add
`Content-Security-Policy: frame-ancestors 'none'` to prevent other sites from
embedding Old Mastodon. Browsers enforce that directive only in response headers.
