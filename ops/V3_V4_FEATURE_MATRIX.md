# v3/v4 daily-use and preservation candidates

This records an earlier batch. For streaming, newer-content fallbacks, recovery,
layout controls and follow-request/list membership coverage added in Sprints 10–12,
see [the current hardening candidate](HARDENING.md).

Updated 2026-12-01. Baselines: v3.5.19 and v4.0.15. This batch is local and
uncommitted. Hosted CI and owner testing on mastodon.social remain separate.

Both versions mount their original `containers/mastodon`, store, routes,
components, dialogs, composer and styles. V4's earlier custom feed scaffold is
removed. All four historical applications now have independent bootstraps and
adapters; no runtime service-layer extraction has happened.

The current source inventory is enforced by `tests/unit/preservation.test.mjs`:

| Frontend | Original files retained | Byte-identical | Documented patches |
| --- | ---: | ---: | ---: |
| v1 | 348 | 316 | 32 |
| v2 | 546 | 522 | 24 |
| v3 | 696 | 668 | 28 |
| v4 | 729 | 692 | 37 |

| Workflow | Coverage / release work |
| --- | --- |
| OAuth and errors | Real mock OAuth, callback/state rejection, insecure remote origins, session reload, expiry recovery and logout. All versions request read/write/follow; old read-only sessions require authorization again. |
| Layout and navigation | Original advanced/single-column modes, desktop/mobile layout, status route refresh, version footer and v4's own mobile menu. |
| Composer and threads | Original reply, CW, unlisted visibility, keyboard submission, status detail and parent display. Other visibility combinations need more cases. |
| Media | Upload/remove/publish with original controls; original media dialog saves attachment descriptions, verified from the published status. Video/audio processing and OCR remain unverified. |
| Polls | Original poll composer and voting controls, with independent HTTP checks of poll options and saved vote. Multiple choice/expiry remain open. |
| Reactions and relationships | Favourite/boost and undo; search/profile, follow/unfollow, mute/unmute and block/unblock through original controls. |
| Lists and bookmarks | Create/rename/delete lists; bookmark/reload/remove through original screens and public APIs. Membership management and list timeline contents need more coverage. |
| Reports | Original category/status/comment wizard submits a report to the mock public API. Production moderation is never exercised by tests. |
| V4 editing | Original Edit control saves an existing post and retains the change after reload. Attachment edits and history comparison need further cases. |
| Notifications and refresh | New local posts and favourites arrive through polling without reload. V3/v4 use their object-shaped subscription parameters, independently of v2's callback contract. |
| Pagination and failures | Actual HTTP with 18-digit IDs, home pagination, and draft retention after token revocation. Rate limits/offline recovery remain open. |
| Preservation | Column pin/move/unpin persistence, original emoji insertion and keyboard-help routes. All original styles remain unchanged; every source patch is recorded. Screenshots are review artifacts, not pixel baselines. |
| Server-only features | Explicit selected-instance handoffs for settings/profile, embeds, push preferences and server-managed filters; see SERVER_HANDOFFS.md. |
| Streaming and new content | Authenticated WebSocket streaming/reconnection remains open. Polling does not fully reflect remote edits/deletions. Newer quote/notification types need explicit fallback coverage before claiming current-server feature parity. |

## V4 port boundaries

The independent v4 bootstrap supplies the initial-state document, locale, selected
server domain and OAuth token, then mounts the copied v4.0.15 application. Its
HashRouter supports Pages refreshes; the modal history boundary retains browser
Back behavior. Marker saves target the selected server and stop after logout.
Column/layout preferences, tag history and banner preferences are scoped to the
frontend version, selected instance and account.

V4 uses the same build plumbing as v2/v3, with its own original source tree.
React Helmet 6.1.0 is pinned in the active root lock. The exact v4 public emoji,
sound and English OCR assets are copied from its pinned commit and verified by
verify-upstream.mjs. No v5 code or historical dependency installation is involved.

## Reproduce

Local validation, 2026-12-01: clean `npm ci` and all four builds passed. The full
88-test Chromium run passed against mastodon_mock. After the final v4 storage
scope change and added read-only-session case, all four builds, all 8 Node checks
and 12 focused layout/preservation/authorization checks passed again. There are
now 89 distinct browser cases. `npm audit` reported zero known vulnerabilities;
all 12,737 imported files matched their pinned Git blobs, and `git diff --check`
passed. Desktop, mobile, single-column, pinned-column, poll and media captures
were reviewed. These results are Windows/Chromium evidence, not hosted Linux CI
or a live-account acceptance test.

Run `npm ci`, `npm run build`, `npm test`, `npm audit` and
`npm run verify:upstream`. The source verifier requires the local reference Git
checkout; tests start the sibling mock server through its frozen uv environment.
Review images under test-results for restored layouts, media, polls and pinned
columns. Release gates remain open for streaming, the listed cases and live
instance validation; successful mock tests do not establish production parity.

Current-server API differences, adapter fixes and deprecated endpoints are listed
in [CURRENT_SERVER_AUDIT.md](CURRENT_SERVER_AUDIT.md).
