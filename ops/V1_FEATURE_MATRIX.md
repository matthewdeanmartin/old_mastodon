# v1 preservation and compatibility status

This records an earlier batch. For streaming, newer-content fallbacks, recovery,
layout controls and follow-request/list membership coverage added in Sprints 10–12,
see [the current hardening candidate](HARDENING.md).

Updated 2026-12-01. Published baseline: dc28b74, Mastodon v1.6.1.
The Sprint 02/03 changes below are local and have not been committed or deployed.
The owner reports that the deployed original multi-column interface loads and
looks right. This is not a claim that every live API workflow is verified.

Local validation: all four builds, 33 Playwright checks and 6 Node checks passed.
All 2,383 imported snapshot files still match the pinned upstream Git blobs.
The desktop, mobile, reordered-column and emoji screenshots were reviewed.

| Workflow | Evidence / remaining work |
| --- | --- |
| OAuth, session reload, logout, scope upgrade | Browser checks with mastodon_mock; old read-only v1 sessions must authorize again. |
| Original desktop deck, mobile tabs, route reload | Browser checks and reviewed screenshots; no custom authenticated shell. |
| Compose, reply, thread parent, CW, unlisted visibility | Original UI writes verified through mock HTTP; Ctrl+Enter covered. Other visibility modes need explicit cases. |
| Image upload, preview, remove, attach to post | Mock browser checks use the current media API. Missing text_url leaves the draft intact. |
| Asynchronous media processing | Unit checks cover 202/206 polling, opaque IDs, timeout and rejected uploads. Mock uploads complete synchronously; real video processing still needs verification. |
| Attachment alt text | v1.6.1 has no editor. Not implemented; use the instance's composer when descriptions are needed. |
| Favourite/boost and undo | Original buttons exercised; server state verified independently. |
| Search and account profile | Current v2 search reaches the original profile UI. Hashtag result conversion is implemented but needs a dedicated case. |
| Follow/unfollow, mute/unmute, block/unblock | Original profile controls and confirmation dialogs exercised; server relationships verified. |
| Notifications | A second mock account favourites a post; the original notification appears through polling. Other/new notification types remain unverified. |
| Pagination and IDs | Actual mock HTTP uses 18-digit IDs above Number.MAX_SAFE_INTEGER, including relationships, media and status routes. Home pagination checked. |
| Polling | Home/notifications and local timeline checked without reload. Federated/hashtag callbacks implemented; dedicated coverage pending. |
| Streaming | Authenticated WebSocket connection/reconnection is not implemented. Polling does not promptly remove deleted posts or reflect all remote edits. |
| Failed writes | Revoked mock token produces the original error notice and preserves the draft. Rate limits, network recovery and empty states need more cases. |
| Cards | Removed endpoint replaced with embedded status.card. No-card detail checked; rich card rendering needs a fixture. |
| Pin/move/unpin columns | Original controls and order persist after reload through account/instance-local settings. |
| Emoji | Original picker inserts an emoji and original local image assets load. Custom instance emoji are not covered. |
| Server-only navigation | Active profile/preferences/about links point to the selected instance, including the profile dropdown. Hidden onboarding and historical external help links still need a full audit. |
| Reports, follow requests, lists of followers/favourites | Original screens are present; workflow validation remains open. |
| Sounds and push | Not enabled. |
| Preservation | All original frontend files retained; every changed source path recorded. All original styles unchanged. Screenshot review exists; deterministic pixel regression baselines remain open. |

## How to reproduce

Run `make test`. `npm test` runs Node's test runner for adapter contracts and
source preservation, then Playwright with the real mastodon_mock HTTP server.
The fixture config supplies three accounts and enforces scopes. A small Python
launcher changes only the mock ID counter so old numeric conversions fail in
tests; it does not replace routes or write to the sibling repository.

Screenshots are written under test-results, including original-v1-desktop.png,
original-v1-mobile.png, original-v1-pinned-columns.png and
original-v1-emoji-composer.png. Review original component/stylesheet diffs with
`node scripts/source-diff.mjs v1` and `git diff --no-index
upstream/v1/app/javascript apps/v1/frontend`.

## Current API references

The adapter follows Mastodon's [asynchronous media contract](https://docs.joinmastodon.org/methods/media/)
and [status/card API history](https://docs.joinmastodon.org/methods/statuses/#card).
For the next streaming task, use the documented
[WebSocket authentication options](https://docs.joinmastodon.org/methods/streaming/#websocket)
and avoid putting access tokens in URLs. Keep these changes per version until
the four original applications are working independently.

Current-server API differences, adapter fixes and deprecated endpoints are listed
in [CURRENT_SERVER_AUDIT.md](CURRENT_SERVER_AUDIT.md).
