# Restore the actual historical applications

All four versions mount their copied upstream applications. Keep original screens
and styles; use narrow adapters for Pages, OAuth and current API compatibility.
Server-only features explicitly link to the signed-in user's instance.

## Sprint 01 — v1 application restoration (published)

Mount upstream `features/ui`, reducers, actions, composer, navigation, columns and
screens. Replace only server integration boundaries: initial state, authentication,
API origin, settings persistence, streaming, asset locations and Pages routing.
Remove the custom sidebar from authenticated v1. Keep the root picker separate;
expose a small switch-version link in the application. Preserve original CSS,
fonts, icons and mobile navigation.

Done means: mock OAuth opens the actual multi-column UI with Compose, Home,
Notifications and Getting started; original navigation opens local/federated
timelines and a status; the composer is present; desktop/mobile screenshots are
reviewed; API calls target the instance; refresh preserves the route. Document
remaining integrations instead of calling the whole app complete.

Result, 2026-12-01: the copied upstream application is mounted and its original
four-column desktop layout and mobile tabs have been visually reviewed. Tests
exercise original navigation, refresh, composer submission and status detail.
The root picker is absent from the authenticated UI; only a small footer link
remains. The copied v1 frontend has 323 byte-identical files and 25 modified files.
The other three editable frontend copies are byte-identical to their baselines
and still await application restoration. Published as dc28b74 on 2026-12-01;
both Actions workflows passed. The owner confirmed the deployed v1 loads and
looks like the original multi-column interface. Broader live testing continues.

## Sprint 02 — v1 daily-use behavior

Exercise original compose/reply, CW, visibility, attachments/alt text, favourites,
boosts, notifications, search, threads, profiles, follow, mute and block. Adapt
removed endpoints and current response shapes. Test large string IDs, pagination,
polling/reconnection, empty/error states and OAuth permission upgrades. Write only
to mastodon_mock in automated tests. No disabled controls masquerading as features.

In progress: original reply/CW/privacy, keyboard submission, image upload/removal,
favourite/boost and undo, search/profile, follow/unfollow, mute/unmute, block/unblock,
notifications, pagination and expired-token draft retention have mock coverage.
All browser fixtures use 18-digit IDs and enforce OAuth scopes. Media now uses
the asynchronous v2 endpoint; the null text-URL and removed card endpoint are
adapted. Local/federated/hashtag polling has been connected. Streaming and the
remaining daily-use cases remain open; see [the matrix](V1_FEATURE_MATRIX.md).

## Sprint 03 — v1 preservation and release gate

Compare the actual upstream component hierarchy and original styles to the port.
Check pinned/reordered columns, keyboard use, mobile tabs, emoji/media and every
server-only link. Add regression screenshots and an explicit feature matrix.
Publish a candidate only when the original workflows are usable; label remaining
unsupported features precisely. Owner checks the live account flow.

In progress: original column pin/move/unpin persistence, keyboard posting,
emoji loading/insertion and active instance links have browser checks. A source
preservation test requires every original file and documents all modified paths;
all original styles remain byte-identical. Desktop/mobile screenshot capture
exists, with pinned-column and emoji captures added. These are review artifacts,
not yet cross-platform pixel baselines. Release remains a candidate until the
open matrix rows are resolved or explicitly accepted as limitations.

## Sprint 04 — v2 application restoration (local candidate)

Mount the v2 upstream application independently. Reuse lessons, not a shared
replacement UI. Preserve v2's simple/advanced interface choices. Match Sprint 01
acceptance, then cover v2-specific polls and navigation.

Result, 2026-12-01: original v2.9.4 application mounted with its own store, routes,
composer, dialogs and full styles. Both layout modes, desktop/mobile navigation,
route reload and OAuth have browser coverage. Poll creation and voting use the
original controls. All 546 source files remain; 527 are byte-identical.
See [the port inventory](V2_V3_PORT.md).

## Sprint 05 — v2 daily use and release gate

Apply the full Sprint 02/03 matrix to v2, including polls. Preserve version-specific
behavior and document current-API adaptations.

Result, 2026-12-01: daily-use candidate covers replies/CW/privacy, keyboard posting,
image uploads/removal, attachment descriptions, polls, favourite/boost and undo,
search/profile, follow/mute/block, pagination, notifications, polling, draft
retention on rejection, column order/pinning and emoji. Source preservation and
review screenshots are included. The release gate is still open for streaming,
remaining workflow cases and owner testing on mastodon.social; see the explicit
[v2 feature matrix](V2_FEATURE_MATRIX.md).

## Sprint 06 — v3 application restoration (local candidate)

Mount v3's original application independently, including its layout modes,
navigation and settings. Match Sprint 01 acceptance.

Result, 2026-12-01: original v3.5.19 application mounted independently. Both layout
modes, mobile navigation, OAuth/error recovery, composer submission, status detail
and route reload are covered. Original confirmations retain browser Back behavior
on Pages hash routes. All 696 frontend files remain, 674 unchanged; original styles
are untouched. V3 daily-use validation follows in Sprint 07. This records the
04–06 batch, now included in repository HEAD f96a994; subsequent counts and
coverage are in the v3/v4 matrix.

## Sprint 07 — v3 daily use and release gate

Apply Sprint 02/03 acceptance, plus lists and bookmarks. Verify preferences and
notification behavior against current APIs.

Local candidate, 2026-12-01: expanded coverage includes original replies/CW/privacy,
media/alt text, polls, reactions, relationships, bookmarks, lists, reports,
pagination, notifications and column/emoji controls. Corrected the v3 polling
boundary to use its object-shaped subscription parameters. Remaining release
cases are recorded in [the v3/v4 matrix](V3_V4_FEATURE_MATRIX.md).

## Sprint 08 — v4 application restoration

Mount the pinned v4.0 application's own tree, styles and layout. Match Sprint 01
acceptance. Do not accidentally substitute later v4 or v5 interface changes.

Local candidate, 2026-12-01: original v4.0.15 container, store, composer, routes,
modals and styles are mounted. Original single/advanced layouts and mobile
navigation remain. Public assets come from the exact baseline commit. The earlier
custom feed scaffold is removed. No v5 source is used.

## Sprint 09 — v4 daily use and release gate

Complete the common functional matrix, plus v4-specific features. Explicitly
handle new server content types without changing the historical interface.

Local candidate, 2026-12-01: the common daily-use suite now runs against v4,
including polls, attachment descriptions, lists/bookmarks and reports, plus its
original edit-post flow. All four versions have explicit server handoffs for
private Rails features. Release gates remain open for streaming, newer content
fallbacks and live testing; see the matrix. This batch is uncommitted.

## Sprint 10 — streaming and reconnection

Implement authenticated streaming independently for each version. Verify reconnect,
subscription cleanup, remote deletions/edits and polling fallback with the mock.
Preserve each historical store/event contract and keep credentials out of URLs.

Local candidate: all four versions now discover the server's streaming host,
authenticate without URL tokens, process original update/delete/notification
events, reconnect and fall back to polling. V1/v2 support remote edits; v2's stale
render cache and v1's initial-load/reconnect overlap are corrected. Column teardown
clears subscriptions and fallback timers. See [streaming details](../ops/STREAMING.md).

## Sprint 11 — release hardening and current-server gaps

Cover newer content/notification fallbacks, remaining list membership/follow-request
cases, rate limits, offline recovery and additional browsers. Recheck every server
handoff. Run owner-authorized live-account checks and prepare a Pages candidate
with explicit limitations; deployment still requires owner authorization.

Local candidate: newer quote/media and notification types have explicit server
handoffs. Rate limits and offline failures retain drafts for manual retry. Original
follow requests and list membership have real mock API coverage. Layout switches
are now labeled in the original navigation footer, separately from the server's
web-interface checkbox. Public mastodon.social metadata probes succeed; authenticated
live-account acceptance remains open. See [hardening notes](HARDENING.md).

## Sprint 12 — maintenance automation and service-layer assessment

Automate upstream/API diff reports, preservation checks and compatibility evidence.
Reconcile runbooks with all four working ports. Assess extraction of duplicate
transport/auth code only after parity is established; do not merge the original
UIs.

Local candidate: `npm run report:compatibility` inventories source preservation,
patch/adapter/lock hashes, optional upstream candidates and public API capabilities.
It compares reports without editing sources or changing baselines. CI generates
the offline report. The extraction assessment recommends transport as the first
future candidate; this batch keeps runtime clients independent. See the
[maintenance runbook](../ops/MAINTENANCE_AUTOMATION.md).

Batch acceptance and publication evidence for Sprints 10–12 is recorded in
[HARDENING.md](HARDENING.md), including the local follow-up for list-write
and v1 timeline-reopening races. Original interfaces remain separate.

## Sprint 13 — adapter translations and session isolation

In progress: [detailed scope](SPRINT_13.md). Move the port's own labels into a
shared adapter catalog that adds to the upstream catalogs. Use the
[translation workflow](../ops/TRANSLATIONS.md) to fill gaps. Review
session and preference isolation in code.

## Sprint 14 — work against the current server

Planned: [detailed scope](SPRINT_14.md). Audit each version's API use against the
server mastodon.social runs now (5.x) and fix differences in the adapters. No new
features in old versions and no offline reconciliation.

## Sprint 15 — Mastodon 4.3 and 5.x baselines

Done locally 2026-12-01: [details](SPRINT_15.md). Add the highest 4.3.x patch release and the
latest 5.x release as new independent apps. v4 stays at 4.0.15. Running 5.x
against older 4.x servers is a later, separate spec.

## Sprint 16 — incremental transport extraction

Planned, gated: [detailed scope](SPRINT_16.md). After all six apps exist, move
equivalent WebSocket lifecycle behavior behind the per-version adapters. Preserve
normalization, polling contracts, stores, reducers, routes, catalogs and screens.

## Sprint 17 — integration tests and release acceptance

Planned, last: [detailed scope](SPRINT_17.md). Firefox-only Playwright suite
against the mock, owner live checks on mastodon.social, and the release record.

## Sprint 18 — Mastodon 5.0.0

Done locally 2026-12-02: v5 moved from 5.0.0-beta.1 to 5.0.0 with
`scripts/upgrade-workspace.mjs` (see ops/UPSTREAM_UPDATES.md). Two patch
conflicts and one moved file resolved; no known vulnerabilities in what ships.

## Sprint 19 — v0, the 2016 interface (reconstructed)

Started 2026-12-02. The August 2016 server-rendered pages (dashboard, home
timeline with compose box, profiles, threads, follower lists) rebuilt as a
browser app from the original templates and stylesheet. Basic features only:
reading, posting, boosts and favourites, paging, browsing without an account.
Not planned: notifications, mentions, search (they did not exist in 2016).

## Sprint 20 — Mastodon 4.7

Started 2026-12-02. v4.7 (4.7.7) added as an eighth version: quote posts,
collections and the Featured tab, tested against the mock
(`tests/e2e/v4.7-features.spec.cjs`). Landing page now 2 rows of 4 cards.
Open: full browser run, owner live check on mastodon.social, SECURITY.md audit
of the v4.7 bundle, handoff update.

## Sprint 21+ — feature backfill and shell

Planned 2026-12-06: [roadmap](FEATURE_BACKFILL.md). Old versions keep their look
but gain quote posts, polls, filters and other current features built from their
own parts (BF track). The shell gets 4.7 design cues, accessibility, i18n, SEO
and a Storybook (SH track). Supersedes Sprint 14's "no newer features" rule.

## Working rules

After every batch, tell the owner which three sprints come next.

Each sprint ends with working code, behavior tests, screenshot review, a recorded
feature/limitation list and a clear next task. Builds and successful login alone
do not count as an interface port. Track copied files and narrow patches so a bot
can compare them against exact upstream commits. Keep upstream snapshots untouched.

These are delivery units, not calendar estimates. Sprint 01 measures the hardest
legacy-build/bootstrap integration; use that evidence to estimate later ports.
There is no basis yet for a six-month estimate.
