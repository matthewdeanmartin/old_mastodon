# Restore the actual historical applications

The published preview is a scaffold, not a completed port. Its custom home-feed
shell does not meet the preservation goal. Replace it with the upstream application
tree; do not expand the scaffold into another bespoke client.

## Sprint 01 — v1 application restoration (implemented locally)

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
and still await application restoration. These changes are not yet published.

## Sprint 02 — v1 daily-use behavior

Exercise original compose/reply, CW, visibility, attachments/alt text, favourites,
boosts, notifications, search, threads, profiles, follow, mute and block. Adapt
removed endpoints and current response shapes. Test large string IDs, pagination,
polling/reconnection, empty/error states and OAuth permission upgrades. Write only
to mastodon_mock in automated tests. No disabled controls masquerading as features.

## Sprint 03 — v1 preservation and release gate

Compare the actual upstream component hierarchy and original styles to the port.
Check pinned/reordered columns, keyboard use, mobile tabs, emoji/media and every
server-only link. Add regression screenshots and an explicit feature matrix.
Publish a candidate only when the original workflows are usable; label remaining
unsupported features precisely. Owner checks the live account flow.

## Sprint 04 — v2 application restoration

Mount the v2 upstream application independently. Reuse lessons, not a shared
replacement UI. Preserve v2's simple/advanced interface choices. Match Sprint 01
acceptance, then cover v2-specific polls and navigation.

## Sprint 05 — v2 daily use and release gate

Apply the full Sprint 02/03 matrix to v2, including polls. Preserve version-specific
behavior and document current-API adaptations.

## Sprint 06 — v3 application restoration

Mount v3's original application independently, including its layout modes,
navigation and settings. Match Sprint 01 acceptance.

## Sprint 07 — v3 daily use and release gate

Apply Sprint 02/03 acceptance, plus lists and bookmarks. Verify preferences and
notification behavior against current APIs.

## Sprint 08 — v4 application restoration

Mount the pinned v4.0 application's own tree, styles and layout. Match Sprint 01
acceptance. Do not accidentally substitute later v4 or v5 interface changes.

## Sprint 09 — v4 daily use and release gate

Complete the common functional matrix, plus v4-specific features. Explicitly
handle new server content types without changing the historical interface.

## Sprint 10 — maintenance and optional deduplication

Freeze preservation screenshots; run the common contract suite against all four.
Reconcile ops runbooks with real adaptations. Only then assess extraction of
transport/auth/data code. Rebranding remains planned until separately requested.

## Working rules

Each sprint ends with working code, behavior tests, screenshot review, a recorded
feature/limitation list and a clear next task. Builds and successful login alone
do not count as an interface port. Track copied files and narrow patches so a bot
can compare them against exact upstream commits. Keep upstream snapshots untouched.

These are delivery units, not calendar estimates. Sprint 01 measures the hardest
legacy-build/bootstrap integration; use that evidence to estimate later ports.
There is no basis yet for a six-month estimate.
