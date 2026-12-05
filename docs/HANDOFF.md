# Handoff — 2026-12-02

State of the work for the next session. Repo: `C:\github\mimb\old_mastodon`.
Read AGENTS.md (parent and repo), README.md, docs/DEVELOPMENT.md, SECURITY.md,
ops/UPSTREAM_UPDATES.md first.

## Status

### Historical client reload recovery (2026-12-04)

The deployment recovery handler ships with v0 through v4.7. A missing entry
script or lazy route chunk can trigger one automatic reload. Drafts and repeat
failures get a manual Reload button. The v4.3 and v4.7 upstream loader edits
are in [the patch ledger](../ops/frontend-patches.json). Run
`npx playwright test update-recovery` to exercise a removed status chunk,
draft preservation, offline use and the reload guard under a subdirectory.
Tabs opened before this change need one ordinary refresh to pick up the handler.

**Newest (2026-12-02, uncommitted): v4.7 — Mastodon 4.7.7**, the eighth version
(quote posts, collections, profile Featured tab). Built like v5 (Vite workspace,
`npm run install:v4.7`); see docs/DEVELOPMENT.md and Sprint 20 in spec/SPRINTS.md.
Landing page is now 2 rows of 4 cards; v4.7 card strings translated into all
languages. `quotes_count` default added to v4.7 and v5 `server-defaults.js`
(boost count showed NaN without it). Tests: `tests/e2e/v4.7-features.spec.cjs`
(the mock lacks `quote_approval`, so that test adds it). axios pin moved to 1.21.1 and
upstream #40884 (emoji request loop) backported; SECURITY.md has both. Landing
page restyled for desktop: two-column hero with 4.x's waving elephant (copied
from upstream/v4.7 by the build, shadow darkened), card hover/chevron, and
the screenshot preview floats beside the hovered row (fixed panel, pointer
passes through) so it is visible above the fold; phones keep in-card thumbnails. Open: owner live check on mastodon.social.

Items 1–5 below were committed by the owner (`84fd9d2`, `aa45a68` "0.1").
Uncommitted since then: the v0 hashtag feed (item 2) and a fix for a flaky v0
smoke test. The owner authorizes commits per batch only (message style
"more...", no co-signatures).

1. **v5 → Mastodon 5.0.0** (from 5.0.0-beta.1). Done with the new
   `scripts/upgrade-workspace.mjs`. Resolved: `modal_root.jsx` and
   `embed_modal.tsx` conflicts; footer moved to
   `features/navigation_panel/footer_links.tsx` (patch manifest updated).
   5.0.0 needs Yarn 4.19.0 and `.yarn/patches` (added to sources.json paths,
   upstream snapshot and workspace). Version label now comes from sources.json
   (Vite `define`). Smoke tests updated: menu button is "Account"; mascot is no
   longer in the compose column; in multi-column the menu is collapsed ("Expand
   Menu") and the Old Mastodon line is inside it. No known advisories in the v5
   browser bundle (123 packages).
2. **v0 — Mastodon 0.1, Aug 2016, reconstructed.** Snapshot `68c93f8b`
   (last server-rendered commit before React). `upstream/v0/app` = original
   Haml/SCSS/images; `apps/v0/frontend` = copy with one recorded patch
   (local Roboto instead of Google Fonts; `background-photo.jpeg` → `.jpg`
   typo fix). React 16 rebuild in `apps/v0/{app,main,api,locale}.jsx/js`,
   built by `scripts/build-v0.mjs`. Pages: sign-in, dashboard home (compose +
   timeline), Edit profile (update_credentials), profiles, threads,
   followers/following, guest browsing (`?server=`; guest start = server's
   contact account). Additions: clickable boost/favourite counters, Prev/Next
   paging, a "‹ Home" link above public pages (2016 had none), an in-app
   hashtag feed (hashtag/mention links in posts stay in the app), footer domain
   links home. Authorized apps and change password stay server links (no API).
   Landing card, hover preview, guest link, README/DEVELOPMENT/SPRINTS updated.
   Two landing strings translated into 26 languages (owner allows 1–2 strings;
   delegate dozens to Sol).
3. **Line endings fixed for good**: `.gitattributes` = `* text=auto eol=lf`,
   plus `-text` for `upstream/**`, `apps/*/frontend/**`,
   `apps/*/app/javascript/**`. 13 stray CRLF files converted. Importer and
   upgrade script export with `core.autocrlf=false`.
4. **Install scripts** now `node scripts/install-workspace.mjs <v>` (reads Yarn
   version from the workspace's packageManager; works on Windows).
5. Earlier in this batch (also uncommitted): multi-column fix for v4.3/v5
   (`initialPath` meta + "Open in advanced web interface" link), security
   backports (v2 reply-cycle loop, v1/v2 emoji re-sanitize, v1–v4 embed iframe
   sanitizer; `tests/e2e/security.spec.cjs`), v4.3 dependency fixes within
   semver (`apps/v4.3/yarn.lock`), referrer policy, missing loading/oops images,
   SECURITY.md.

## One sign-in for the whole site (2026-12-03, uncommitted)

apps/adapter-auth/signin.mjs: shared sign-in (localStorage with "Stay signed in",
default on; sessionStorage otherwise), one app per server remembered
(old-mastodon:apps), one callback page site/signed-in/ (forwards to
pending.returnTo, same-site only), pending key old-mastodon:oauth. The 8
session.js are generated from one template (kept identical; see
tests/unit/session-parity.test.mjs). Logout revokes the token and clears every
version's copy; v1's two inline logout links now call it. Hosted runbook: one
redirect address (signed-in/), shared_sign_in = default of the checkbox (true),
upgrade note. Rehearsal opens all 8 versions after one sign-in.
Next: Part 2, Browser settings / Server settings pages per version.

## Tests switched off for the mastodon_mock lock bug (2026-12-03)

mastodon_mock answers some writes with 500 "database is locked" during the full
suite (../mastodon_mock/bugs/mastodon_mock/bugs.md). 8 test definitions that
failed because of it call skipUntilMockLockFixed(test) (tests/e2e/mock-lock.cjs)
and show as "fixme". Re-enable with OLD_MASTODON_MOCK_LOCK_FIXED=1, or delete
the calls once the mock is fixed. The owner will re-enable them.

## Layout on the sign-in screen (2026-12-03, uncommitted)

v2–v5: apps/<v>/layout-select.jsx + apps/adapter-layout/layout.mjs. Choice kept
in localStorage (old-mastodon:layout); when set it always wins and is written into
that version's settings.pagesAdvancedLayout, else the version's default
(multi-column v2–v4, single v4.3+). The footer switches are gone: layout and
language are changed in Client settings. Tests:
tests/e2e/layout-choice.spec.cjs. README has a short "Why it may not look like
your usual Mastodon" section.

## Appearance: Auto / Dark / Light (2026-12-03, uncommitted)

site/appearance.js (dist/appearance.js) runs in every version's <head>; choice
shared in localStorage (old-mastodon:color-scheme); per-version default via
<html data-default-color-scheme> (dark for v0–v4.3, auto for v4.7/v5). Modes:
tokens (4.7/5: data-color-scheme), stylesheets (2.9–4.3: their own mastodon-light,
built from style-light.scss; additions moved to _old-mastodon.scss),
experimental (v0 targeted overrides, v1 inverted; loud warning on the sign-in
screen). Selector: apps/<v>/appearance-select.jsx. The appearance strings are
in the shared app-label catalog. Tests: tests/e2e/appearance.spec.cjs.

## Push notifications + filtered-notifications link (2026-12-03, uncommitted)

apps/adapter-push/push.mjs + site/push-sw.js (copied to dist/push-sw.js): sign-in
checkbox in v1–v5 asks permission during the click, requests the `push` scope,
subscribes via /api/v1/push/subscription (one subscription per browser; replaced
on each new subscribe), removed on sign-out. v1–v4: filtered-notifications.jsx +
one-line patch in features/notifications/index.js links to the server's
/notifications/requests when /api/v2/notifications/policy reports some waiting.
Runbook app scopes now include `push`. Tests: tests/e2e/push-notifications.spec.cjs,
tests/unit/push.test.mjs, rehearsal check 5 (real 5.0.0 stores the subscription).
Not tested: delivery of a real push (needs a real browser and push service).
Two strings translated (owner's 1–2 string allowance).

## Hosted-mode rehearsal (2026-12-03, uncommitted)

docker/hosted-mode (compose: Mastodon 5.0.0 + Caddy HTTPS), scripts/hosted-mode.mjs
up|test|down, make hosted-*, tests/hosted + playwright.hosted.config.cjs. Uses
the runbook's own Ruby and JSON blocks. Verified: cold up 34 s (images cached),
2/2 checks pass; with superapp off they fail (test clears earlier approvals
first, since Mastodon skips Authorize for an already-approved app). Needs port
443 on 127.0.0.1.

## Contract smoke tests (2026-12-03, uncommitted)

tests/unit/contract-{http,react,adapters,toolchain}.test.mjs + helpers/contract.mjs
(see docs/DEVELOPMENT.md). Run with npm run test:unit: 125 unit tests, ~3.5 s.
New dev dependency: jsdom 31.0.1 (happy-dom rejected: DOMPurify passed unsafe
markup on it). scripts/build-v43.mjs now exports v43Compat for the tests.

## Tier 1 quality gates (2026-12-03, uncommitted)

spec/hosting_automated_test_ideas.md (Tiers 2–3 are proposals only). New:
tests/unit/session-parity.test.mjs, tests/unit/hosted-config.test.mjs,
tests/e2e/oauth-edge-cases.spec.cjs, token-containment.spec.cjs,
hostile-content.spec.cjs. Found a real XSS in v4.3 via hostile bios/fields;
fixed with apps/adapter-safety/server-data.mjs at every version's boundary
(api.js normalizeResponse v1–v4, server-defaults.js v4.3–v5, v0 api.js,
session.js json()). Full run: 63 unit, 262 browser (~7 min).

## Client settings and minimal footers (2026-12-03, uncommitted)

site/settings (bundled to dist/settings/settings.js): Language (site-wide
old-mastodon:locale; clears the per-version keys and reloads), Appearance,
Layout, Stay signed in, Notifications, link to the server's settings. Every
version's footer is now just "Old Mastodon: Client settings · Other versions"
(links ../settings/?from=<v>), plus the "language couldn't be loaded" notice
when that happens; the layout-switch.jsx files were deleted. The sign-in screens
keep their Language/Layout/Appearance choices. The page shows the language of
the version it was opened from.

Mastodon's website-only settings: apps/adapter-settings/web-settings.mjs lists
them (id, versions that read it, meta key if different, options). Stored in
localStorage 'old-mastodon:web-settings' only when chosen; each main.jsx spreads
webSettings('<v>') over its initial-state meta (4.3+ also uses it for the
reduce-motion classes). Nothing chosen = the version's own value. Client
settings lists only the version's settings when opened with ?from=<v>. Strings:
old_mastodon.web.* in all 27 catalogs. Tests: tests/unit/web-settings.test.mjs,
the last test in tests/e2e/client-settings.spec.cjs.

## Hosted mode (2026-12-03, uncommitted)

For instance admins: `old-mastodon.json` next to the version folders switches
it on (apps/hosted/hosted.mjs, wired into all eight session.js). Uses the
admin's pre-registered superapp (no Authorize screen), signs in at once
(`auto_sign_in`), optional `shared_sign_in` (token in localStorage, checked
before use, cleared on sign-out). No file = unchanged GitHub Pages behaviour.
Runbook: docs/HOSTED_MODE.md. Tests: tests/e2e/hosted-mode.spec.cjs.

## Preferences (2026-12-03, uncommitted)

All seven SPA versions read GET /api/v1/preferences at sign-in (not for guests;
errors keep defaults): sensitive media, expand CWs, autoplay GIFs, default
visibility/sensitive/language, quote policy (4.7, v5). Own boosts/posts is
applied by the server. Column layout and theme have no API (only the
Rails-rendered page and a session+CSRF-only write endpoint). Tests:
tests/e2e/preferences.spec.cjs.

## Verification status

- 2026-12-02, with the hashtag feed: build OK, **33/33 unit**, full browser run
  160/161; the one failure was a race in the v0 smoke test (typing before the
  home timeline's first render). Fixed by waiting for the timeline; the v0 smoke
  tests then passed 30/30 over ten repeats, and the full smoke set 17/17.

## Next steps

- Ask the owner to push the hashtag-feed batch (or push if authorized).
- Owner's live checks on mastodon.social in Firefox, especially v0, v4.3, v5.
- Use the translation workflow in ops/TRANSLATION_HANDOFF.md for new strings.
- Optional, owner's call: v0 Follow/Unfollow button (would be an invention).
- Later: Sprint 16 (shared streaming code) only if wanted; future v5 upgrades
  per ops/UPSTREAM_UPDATES.md.

## Gotchas

- Shell: Git Bash. Python one-off scripts: write to the scratchpad and run
  them; heredocs eat backslashes in regexes.
- Playwright leaves servers on ports 4187/3199 if a run is killed; stop them
  before rerunning.
- Pushes run only smoke tests in CI; full suite = Actions "Run workflow" with
  "full", or `npm run test:e2e` locally.
- React 16 (v0–v1) recycles events: capture `event.currentTarget` before `await`.
- The mock can't stream to v4.3/v5 (`/api/v1/streaming/` path); real servers can.
