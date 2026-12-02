# Local development and tests

The production build is static JavaScript/CSS/HTML. There is no Ruby runtime.
Node builds with esbuild and Dart Sass. The initial toolchain uses React 16.14
with Redux 3 for v1 and aliased Redux 4/React Redux 7 for v2–v4.
Version-specific dependency aliases preserve incompatible historical APIs. Every app has separate source and adapters. Do not upgrade
major dependencies without exercising all four versions.

```sh
npm ci
npx playwright install chromium
make test
make serve
```

`make test` (or `npm test`) runs the unit tests and the quick browser smoke tests
(the landing page plus a sign-in for each version, about 15 seconds). The full
browser suite takes about 4 minutes: run `make test-all` or `npm run test:e2e`
before a release or after changing an adapter. In GitHub Actions, pushes run the
smoke tests; use **Run workflow** with "full" ticked for the whole suite.

The landing page's version screenshots (`site/previews/*.jpg`) come from the mock
server's made-up accounts, never a real server. Refresh them with `npm run previews`
after a visible change, then commit the images.

Open http://127.0.0.1:4187/old_mastodon/v1/ . The test configuration launches
the sibling `../mastodon_mock` with uv, its frozen lock, UTF-8 mode and disposable
in-memory state on port 3199. It does not modify the sibling repository or use
its Angular UI. Both ports must be free; tests never reuse an unknown server.

Playwright tests use real HTTP and the mock's OAuth account picker. Its permissive
OAuth implementation does not establish production PKCE enforcement. The client
sends S256 PKCE and checks state/expiry, but real mastodon.social login still needs
an owner-run check. No production account has been used during development.

Session credentials are tab-scoped in sessionStorage; app registration credentials
exist only for the pending OAuth exchange and are removed on callback. No secret
is compiled into the bundle. Log out clears local credentials; it does not revoke
the grant at the instance. all versions request read/write/follow; old read-only sessions require reauthorization.

The test harness currently covers sign-in, home timeline, content warnings,
refresh persistence, instance settings links, logout, invalid sign-in input, expired-session recovery, the picker and mobile overflow.
v1 mounts the copied original application. The expanded suite covers replies,
CW/privacy, image uploads, favourite/boost, profile relationships, pagination,
notifications, pinned columns, emoji and failed-write draft retention. See
[the feature matrix](V1_FEATURE_MATRIX.md) for exact scope and remaining gaps.
The mock fixtures enforce OAuth scopes and generate 18-digit IDs through a
test-only launcher, exposing precision bugs that smaller mock IDs would hide.
Node's built-in test runner checks asynchronous media and source preservation
before Playwright. All original source patches are listed in frontend-patches.json.
All four versions mount their original applications. V3/v4 add daily-use,
lists/bookmarks, media descriptions and original dialog checks; v4 adds editing.
Server-handoff tests use two different instance origins. See V3_V4_FEATURE_MATRIX.md,
SERVER_HANDOFFS.md and spec/SPRINTS.md.

`npm audit` is part of dependency-change verification. Immutable 3.8.4 fixes
advisories in the original 3.x line. A node-fetch 2.7.0 override prevents reintroducing an affected legacy
transitive dependency; OAuth uses native fetch and original application actions use Axios.

The source snapshots remain byte-identical to upstream. `npm run verify:upstream`
checks them against the reference Git checkout. The local server deliberately
serves only the Pages project prefix to catch accidental root-relative paths.

## Additional browser and maintenance checks

Run `npx playwright install firefox`, then
`PLAYWRIGHT_BROWSER=firefox npx playwright test restored-applications streaming server-handoffs hardening`.
The default complete suite still uses Chromium. Generate an offline source report
with `npm run report:compatibility`; optional instance probes and upstream candidate
diffs are documented in MAINTENANCE_AUTOMATION.md.

The mock harness has explicit streaming protocol/disconnect and fault-response CORS
adaptations; see STREAMING.md before updating the pinned mock revision.
