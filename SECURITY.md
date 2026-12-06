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
notes (1.6.1–2.4). Only fixes in the web interface's own code apply here. v5
(5.0.0) already contains every relevant fix; v4.7 (4.7.7) has all but one,
backported below.

| Fix | Upstream | Applies to | Change here |
|---|---|---|---|
| A custom emoji whose animated image fails to load was re-requested endlessly (a server could make tabs flood it) | #40884, 5.0.0 | v4.7 | Ported the upstream fix. |
| Link-preview embed code could carry script (XSS) | CVE-2023-36459, fixed on servers | v3, v4 | Embed HTML is reduced to a plain `https` iframe before display, even if a server sends it unsanitized. |

`tests/e2e/security.spec.cjs` covers the embed fix, and checks that v3 and v4
(which already contain #17041) don't hang on a reply cycle.

v1 (1.6.1), v2 (2.9.4) and v4.3 (4.3.23) were retired on 2026-12-06
([release families](spec/RELEASE_FAMILIES.md)). Their backports of #17041 and
#20640 left with them.

## Dependencies

Policy: fix known vulnerabilities in code that reaches the browser, only within
the version ranges each release already declares. No major upgrades.

- **v0, v3, v4** (shared `package.json`): `npm audit` reports no vulnerabilities. The
  old libraries are already on the last release of their major versions.
- **v4.7**: Mastodon 4.7.7 pins axios to exactly `1.19.0`, which has twelve
  advisories fixed in 1.20.0. `apps/v4.7/package.json` pins `1.21.1` instead,
  the version 5.0.0 ships. No other package in its browser bundle has a known
  advisory; core-js 2 and intersection-observer are flagged only as deprecated.
- **v5** (5.0.0): none of the 123 packages in its browser bundle has a known
  advisory; the workspace's 22 advisories are all in build tooling.

To check what reaches the browser, build with `OLD_MASTODON_METAFILE=1` and
compare `dist/v4.7/packages.json` or `dist/v5/packages.json` with
`yarn npm audit --environment production --recursive --json` in that workspace.

## Hardening already in place

- Every version treats server data as untrusted, since people can sign in to any
  server. All API and streaming responses pass through one sanitizer
  (`apps/adapter-safety/server-data.mjs`): post, bio and profile-field HTML is
  cleaned with DOMPurify, link-card embed code is reduced to plain `https`
  iframes, and link and image addresses must be `http(s)`. Before 2026-12-03,
  the 4.x redesign and v5 relied on the server to sanitize, and a hostile server
  could run script in the since-retired v4.3 through a bio or profile field.
  `tests/e2e/hostile-content.spec.cjs` checks every version.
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
