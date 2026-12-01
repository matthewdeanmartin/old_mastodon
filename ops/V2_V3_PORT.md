# v2 and v3 original application ports

Historical record of Sprints 04–06, validated 2026-12-01. Those changes are now
included in repository HEAD f96a994. Counts and test totals below describe that
batch. For subsequent v3 daily-use work, v4 restoration and updated limitations,
see [V3_V4_FEATURE_MATRIX.md](V3_V4_FEATURE_MATRIX.md) and
[SERVER_HANDOFFS.md](SERVER_HANDOFFS.md).

Both versions now mount their copied upstream `containers/mastodon` application:
v2.9.4 and v3.5.19. That container initializes the original Redux store, actions,
reducers, routes, columns, composer, dialogs and screens. The old custom feed
shells and their standalone status copies have been removed. The root selector
stays separate; a small application footer switches version or layout.

V2 retains 527 of 546 original frontend files byte-for-byte. V3 retains 674 of
696. Every original stylesheet is unchanged. The changed paths and reasons are
listed in [frontend-patches.json](frontend-patches.json), enforced by Node tests.
The immutable snapshots also include the original emoji and sound assets; v3's
original English OCR data is included. Verify those bytes with
`npm run verify:upstream` against the reference Git checkout.

## Boundaries

Each version has independent session, API, settings, navigation and polling
adapters. There is no shared runtime service layer. The shared modern-compat
build plugin handles legacy decorators, module aliases and the original
build-time emoji compression; it does not rewrite source text.

- `main.jsx` supplies the Rails initial-state document and mounts the original
  application. Both original single-column and advanced layouts are selectable.
- `session.js` registers the OAuth application on the chosen instance, requests
  read/write/follow with PKCE and checks state and expiry. Old read-only sessions
  require authorization again. Logout clears the tab's credentials.
- `api.js` supplies the instance origin and bearer header, rejects cross-origin
  pagination requests, sanitizes status/profile HTML, retains opaque IDs,
  translates retired search URLs and rejects malformed BlurHash previews.
  Media description updates use URL-encoded form fields.
- Settings and historical caches are namespaced by version, instance and account.
  Layout and column order persist locally; private Rails settings are not called.
- Hash routing makes reloads work beneath the Pages project/version path. V3's
  modal Back buffer uses native browser history state because hash history
  cannot carry the original modal state. Original dialogs and focus controls stay.
- V2 uploads use the current asynchronous media API and bounded processing wait.
  V3 retains its original v2 media upload implementation for its next daily-use
  sprint. New posts appear immediately even while polling replaces streaming.
- V3 page-close markers use the selected instance, with no request after logout.
- Server-only links open on the selected instance. V2 logout is intercepted;
  v3 retains its original logout confirmation.

## Dependency choices

The active root package-lock.json pins the build dependencies. Original upstream
yarn locks remain evidence, not installation instructions. React 16.14 is retained.
Npm aliases keep Redux/React Redux, Immutable, emoji-mart, react-select and textarea
versions separate where the historical applications require different APIs.

V2's original Git-hosted emoji-mart fork could not be installed under the machine's
remote-dependency policy. The pinned registry 2.11.2 release is used with a small,
documented adaptation to the original emoji data compressor. V3 uses its historical
emoji-mart-lazyload family. Emoji UI insertion and local assets have browser checks.
Tesseract worker/core assets and original English data ship locally; OCR recognition
still needs end-to-end validation. The original upstream package files are not
installed. The local npm policy also blocked dependency lifecycle scripts during
the clean install; the build succeeds without approving them.

## Validation and release limits

Local validation on 2026-12-01: clean `npm ci`, all four builds, 50 Playwright
checks and 8 Node checks passed. `npm audit` reported zero known vulnerabilities.
All 8,926 imported files matched their pinned Git blobs. Desktop, mobile,
single-column, poll-result and reordered-column screenshots were reviewed.
Validation ran on Windows/Chromium; hosted Linux CI and live mastodon.social
checks have not run for these uncommitted changes.

See [V2_FEATURE_MATRIX.md](V2_FEATURE_MATRIX.md) for the v2 daily-use evidence.
V3 restoration checks cover OAuth and error recovery, desktop/mobile navigation,
both layouts, composer submission, status detail and route reload, modal Back and
logout confirmation. Its broader daily-use matrix is Sprint 07.

Neither version is a finished release. Authenticated WebSocket streaming, push
and sounds remain open. Polling refreshes every 20 seconds and does not fully
reflect remote edits or deletions. OCR, rich embeds, reports, follow requests,
network recovery and newer server content types need further validation. Owner
testing against mastodon.social remains separate from mock-server evidence.

Reproduce with `npm ci`, `npm run build`, `npm test`. Playwright starts the actual
sibling mastodon_mock HTTP server with a frozen lock, scope enforcement and
18-digit IDs. No automated write targets a real account. Desktop, mobile,
single-column, polls and reordered-column images are saved under test-results.
