# Self-hosting

You don't need to host anything to use Old Mastodon. The public copy at
https://matthewdeanmartin.github.io/old_mastodon/ works with any Mastodon server.
Host your own copy only if you want to control the build, change it, or keep
using it if the public copy goes away.

The output is static HTML, JavaScript and CSS. No server-side code runs and no
secrets are compiled in. Each sign-in registers a fresh OAuth app on the chosen
Mastodon server, with its callback set to the page's own URL.

If you run a Mastodon server and want to host Old Mastodon for its users, with
sign-in that skips the server address and the Authorize screen, follow
[HOSTED_MODE.md](HOSTED_MODE.md).

## Requirements

- Node.js 24 (the version CI uses) and npm.
- For tests only: Python with [uv](https://docs.astral.sh/uv/), and a checkout of
  [mastodon_mock](https://github.com/matthewdeanmartin/mastodon_mock) next to this
  repository.

## Build

```sh
git clone https://github.com/matthewdeanmartin/old_mastodon.git
cd old_mastodon
npm ci
npm run install:v4.3
npm run install:v4.7
npm run install:v5
npm run build
```

The site is written to `dist/`: a version picker at the root and one app each in
`v1/` through `v4/`.

## The `/old_mastodon/` path

The build assumes it is served under the `/old_mastodon/` path prefix. Asset URLs
in `scripts/build.mjs`, the app entry points (`apps/v*/main.jsx`) and the picker
(`site/index.html`) all use that path. You have two options:

- **Serve it at `/old_mastodon/`.** For example, copy `dist/` to
  `https://example.com/old_mastodon/`. This needs no code changes.
- **Use a different path.** Replace `/old_mastodon/` in the files above, rebuild,
  and check that every version loads its assets and completes sign-in.

## Try it locally

For an end-user installation from a portable archive, follow the [localhost user guide](LOCALHOST.md).

```sh
npm run serve
```

Open http://127.0.0.1:4187/old_mastodon/ . The local server only serves the
`/old_mastodon/` prefix, so stray root-relative paths fail visibly.

## GitHub Pages (fork)

1. Fork the repository and keep the name `old_mastodon`, so the Pages URL is
   `https://<you>.github.io/old_mastodon/`.
2. In the fork's settings, set Pages to deploy from **GitHub Actions**.
3. Push to `main`. `.github/workflows/pages.yml` builds the site, runs the
   browser tests against a pinned mastodon_mock, and publishes only if they pass.

No repository secrets or Mastodon tokens are needed. The maintainer's deployment,
verification and rollback checklist is in [ops/DEPLOY.md](../ops/DEPLOY.md).

## Any other static host

Upload `dist/` so that it is served under `/old_mastodon/`. The host needs:

- HTTPS. The OAuth authorization code comes back to the page in its URL, and the
  page sends it, with the PKCE verifier, to the Mastodon server.
- Directory URLs (`.../v2/`) that serve `index.html`. Don't add SPA rewrites that
  strip the `code` and `state` query parameters from the OAuth callback.
- Normal MIME types for `.js`, `.css`, `.wasm` and the image formats.

The generated HTML carries the same [Content Security Policy](../SECURITY.md#content-security-policy)
as GitHub Pages. If your host can set HTTP response headers, add
`Content-Security-Policy: frame-ancestors 'none'` to prevent other sites from
framing your copy. A header policy and the HTML policy are both enforced.

## After deploying

For each of `/v1/` to `/v4/`: load the page, sign in to a server, approve the app,
check that Home loads, reload the page, then log out. Logging out clears the
credentials stored in the browser tab. It does not revoke the app's authorization
on the server; do that in that server's settings if you need to.

## Tests

```sh
npx playwright install chromium
npm test
```

See [ops/LOCAL_DEVELOPMENT.md](../ops/LOCAL_DEVELOPMENT.md) for the mock-server
setup and the additional Firefox and maintenance checks.
