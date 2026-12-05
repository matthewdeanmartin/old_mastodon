# Development and project notes

The maintainer notes that used to be in the README. For hosting your own copy, see
[SELF_HOSTING.md](SELF_HOSTING.md).

## Status

All four versions mount their complete copied upstream applications, with their
original composers, navigation, dialogs and styles. V2–v4 keep both their
single-column and advanced (multi-column) layouts. Each version has its own
adapters. Live streaming reconnects and falls back to polling. Layout (v2–v5),
language and appearance are chosen on the sign-in screen or in Client settings
(site/settings), which every version's footer links to. The server's own
advanced-web-interface checkbox does not control this client. See
[layout and hardening notes](../ops/HARDENING.md). Security backports are listed in [SECURITY.md](../SECURITY.md).

Work follows [the restoration sprints](../spec/SPRINTS.md). See the
[v1 matrix](../ops/V1_FEATURE_MATRIX.md), [v2 matrix](../ops/V2_FEATURE_MATRIX.md),
[v3/v4 matrix](../ops/V3_V4_FEATURE_MATRIX.md) and
[server-only handoffs](../ops/SERVER_HANDOFFS.md). Current changes are local
candidates. Mock coverage does not show full parity with a live server.
Use [compatibility reports](../ops/MAINTENANCE_AUTOMATION.md) to compare API and
source changes without rebasing or merging the historical UIs.

The pre-v5 HTML loads a small recovery script before the client entry point.
v0–v4 ship the application in one bundle. v4.3 and v4.7 also load route chunks
on demand, so their startup and route-loader catches report module failures
to the same script. Recovery reloads the current URL once per minute per tab
and version. A draft, an offline browser, or an unavailable reload guard leaves
reload under the user's control. See [the frontend patch ledger](../ops/frontend-patches.json)
and [the browser tests](../tests/e2e/update-recovery.spec.cjs).

## Local build and tests

```sh
npm ci
npm run build
npm run serve
```

Open http://127.0.0.1:4187/old_mastodon/v1/ . Browser tests use Playwright and the
sibling `../mastodon_mock` server. See [local development](../ops/LOCAL_DEVELOPMENT.md).

### Shell publication checks

`npm run build` validates picker and comparison messages in every landing-page locale, including the layout labels and named placeholders. The two English guides are outside the translation inventory.

| Command after building | Coverage |
| --- | --- |
| `npm run check:links` | Checks local HTML links, fragments, assets, CSS references and manifest destinations under a project Pages mount. Each historical client is a destination at the edge of the shell. |
| `npm run check:search` | Rehearses canary stamping and production metadata generation against the built HTML. Checks the sitemap, canonical URLs, complete reciprocal language alternates, share previews and the custom 404 at a deep address. Publication also checks the assembled channel against the real Pages base URL. |
| `npm run check:external-links` | Follows outgoing shell URLs and reports the referring page. Pages builds use `-- --warn-unverified` to block confirmed HTTP 404/410 responses and report connection failures, throttling and access denials separately. The local command exits unsuccessfully for either type of finding. |

For the periodic historical-client review, see the [client link audit](../ops/CLIENT_LINK_AUDIT.md).

### Shell accessibility

`npm run build` checks the emitted shell HTML for a page language, title, main landmark, main heading, image alternatives, unique IDs and valid label references. It reads the public route registry, so new picker locales and guides join the check automatically. Settings, the sign-in return page and the license are also checked.

After building, run `npx playwright install chromium` and `npm run test:a11y`. The browser gate serves the built files locally and needs no Mastodon server or account. A nonempty axe violation report fails the test and identifies the page, rule and affected controls. The Pages workflow runs this gate before uploading a candidate. The release workflow runs it before attaching the localhost archive.

| Surface | Finding and fix |
| --- | --- |
| Version picker | Keyboard users can now jump to the version cards. The screenshot stays available when the pointer moves onto it, Escape dismisses it, and keyboard focus stays on the card. The decorative floating copy no longer announces a duplicate caption. |
| Client settings | Layout and version-specific settings now expose their explanatory text as accessible descriptions. An invalid storage address receives focus and points to its validation message. |
| Sign-in return | The waiting message now has a main landmark and a heading before the redirect runs. |
| Project-owned sign-in forms | The 2016 sign-in container overflowed a 320-pixel viewport. The form now fits, has a persistent server label and has larger footer link targets. Button and link contrast were corrected across affected themes. A raw catalog identifier no longer supplies an invalid pronunciation tag. |

The browser suite runs applicable axe WCAG A/AA rules through 2.2 and axe best-practice rules, checks narrow-screen reflow, and drives the skip link, language disclosure, screenshot and update-recovery controls from the keyboard. Version routes are exercised signed out. The tests target the sign-in forms and recovery notice. The historical timelines, composers and other upstream screens are outside the gate.

Screen-reader speech, reading order in a long translation, and usability with magnification still need human review. When changing those flows, try the picker and settings with NVDA or VoiceOver and follow focus through errors and navigation. [W3C accessibility checks](https://www.w3.org/WAI/test-evaluate/easy-checks/) · [Playwright accessibility testing](https://playwright.dev/docs/accessibility-testing)

### Hosted-mode rehearsal (real Mastodon in Docker)

`make hosted-up`, `make hosted-test`, `make hosted-down` run Mastodon 5.0.0 and a
hosted copy of `dist/` in Docker, do docs/HOSTED_MODE.md's steps 2–3 with the
runbook's own snippet and JSON, and check step 4 in a browser. Run it after
changing sign-in code or the runbook. See [docker/hosted-mode](../docker/hosted-mode/README.md).

### Contract smoke tests (no browser)

`npm run test:unit` includes `tests/unit/contract-*.test.mjs`: happy-path checks
that the code we ship still works with whatever React, axios, DOMPurify and Node
it runs on. Run them after any dependency or Node upgrade; they take a few
seconds. They don't re-test Mastodon's own components.

- **contract-http:** each version's request client, with its own installed
  axios, makes real requests to a tiny local server: token sent, other servers
  refused, paging, 429 waits, error shapes, sanitized responses.
- **contract-react:** each version's React (16, 18 or 19) renders our adapter
  components and a few Mastodon components to HTML.
- **contract-adapters:** the shared sanitizer, response defaults and normalizing,
  translation plurals, and the settings storage key (changing it would lose
  people's saved layouts).
- **contract-toolchain:** the build scripts on this Node, and (after a build)
  that every page in `dist/` loads only files the build produced.

`tests/unit/helpers/contract.mjs` compiles each version's real modules with that
version's own build settings and imports them, with jsdom as the DOM. (happy-dom
was tried first: DOMPurify passed unsafe markup on it.) The v4.3+ tests need the
workspaces installed (`make install`).

## Mastodon 0.1, reconstructed (v0)

v0 is the server-rendered Mastodon of 18 August 2016 (commit `68c93f8b`, the
last before the React app). It had no browser code, so unlike the other versions
it is a reconstruction: `upstream/v0/app` holds the original Haml templates,
stylesheets and images; `apps/v0/frontend` is a copy with one recorded stylesheet
patch; and `apps/v0/*.jsx` rebuild the pages in React 16 with the original
markup and class names (each component names its template). Built by
`scripts/build-v0.mjs`. The 2016 Edit profile page works through the API's
`update_credentials`; Authorized apps and Change password stay links to the
server, because the API cannot list or revoke a user's apps or change a
password. Additions that did not exist in 2016: clickable boost/favourite
counters, paging, a Home link on public pages, browsing without an account, and
a hashtag feed (`#/tags/<name>`): hashtag and mention links in posts and bios
stay in the app instead of opening the server's pages.

## Mastodon 4.3 (v4.3)

4.3 is built like v5, in its own Yarn workspace (`apps/v4.3`, 4.3's own lockfile,
`npm run install:v4.3`), with its source at `apps/v4.3/app/javascript`. Its
original Webpack 4 build does not run cleanly on current Node, so
`scripts/build-v43.mjs` builds the same source with esbuild and reproduces what
the frontend needs from `config/webpack` (path aliases, SVGR icons, asset files,
Tesseract files and the build-time emoji table). Its adapters match v5's.

## Mastodon 4.7 (v4.7)

The last 4.x (4.7.7), in the 4.3 design with quote posts, collections and the
profile Featured tab. 4.4+ uses Vite, so v4.7 is built exactly like v5
(`apps/v4.7`, `npm run install:v4.7`, `buildVite` in `scripts/build-v5.mjs`). It
was created by copying the v5 workspace and running `scripts/upgrade-workspace.mjs
v4.7 v4.7.7`; patches are under `v4.7` in `ops/frontend-patches.json`.

## Mastodon 5.0 (v5)

v5 is built differently from v1–v4. Mastodon 5.0 uses React 19, TypeScript and
Vite, so `apps/v5` is its own Yarn workspace with Mastodon's own `package.json`
and `yarn.lock`, and its source sits at `apps/v5/app/javascript` (the same depth
as upstream, which some upstream code relies on). Install it once with
`npm run install:v5` (Yarn 4.18.1 from npm, lockfile frozen, install scripts
off); `npm run build` then builds it with `apps/v5/vite.config.mts`.

The adapters beside the source replace what the Rails server did: `main.jsx`
signs in and builds the initial state, `server-links.js` sends links to
server-rendered pages (settings, admin, sign-out) to the user's server, and
`settings.js` keeps settings in the browser. Patches to the copied source are
listed under `v5` in `ops/frontend-patches.json`.

## Upstream sources

The six independent source baselines are Mastodon v1.6.1, v2.9.4, v3.5.19,
v4.0.15, displayed as v1–v4, v4.3.23 as v4.3, v4.7.7 as v4.7, and v5.0.0 as v5. Exact commits are recorded in
[sources.json](../sources.json). `upstream/` contains untouched frontend source,
the original dependency locks and build references. Do not install or run those
historical packages directly. The adaptations live separately under `apps/v1`
through `apps/v5`.

Verify the imported files against a local Mastodon Git checkout:

```sh
node scripts/verify-upstream.mjs ../REFERENCE/mastodon
```

For a fresh import only, use `node scripts/import-upstream.mjs <checkout>`. The
importer refuses to overwrite existing snapshots and verifies tag commits. Run
`python -X utf8 scripts/import-runtime-assets.py` to import the v2–v4 public
emoji and sounds, and the v3/v4 English OCR data, from the same pinned commits.

See [future updates](../ops/UPSTREAM_UPDATES.md) before adding or advancing a
baseline. Rebranding is planned but not implemented.

## Licensing obligations

Mastodon source is copyright its original contributors and distributed under the
GNU Affero General Public License v3. Keep the source notices and the per-version
licenses, and link the corresponding source from the deployed apps.
