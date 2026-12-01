# v2 preservation and compatibility status

This records an earlier batch. For streaming, newer-content fallbacks, recovery,
layout controls and follow-request/list membership coverage added in Sprints 10–12,
see [the current hardening candidate](HARDENING.md).

Updated 2026-12-01. Baseline: Mastodon v2.9.4. Local candidate; not deployed.
This matrix records tested workflows and release gaps rather than equating a
successful build with a complete port.

| Workflow | Evidence / remaining work |
| --- | --- |
| OAuth, reload, logout, scope upgrades, expired credentials | Browser checks with mastodon_mock. Read-only preview sessions must authorize again. Real mastodon.social login needs an owner check. |
| Original advanced and single-column layouts, mobile tabs | Original application mounted, route refresh checked, desktop/mobile screenshots reviewed. |
| Compose, reply, CW, unlisted visibility, thread | Original controls and Ctrl+Enter write through real mock HTTP. Parent/reply IDs stay opaque strings. Other visibility modes need explicit cases. |
| Image upload, preview, removal and publication | Browser checks, including absent legacy text_url and invalid BlurHash. Asynchronous processing, timeout and rejection have adapter tests; real video processing remains open. |
| Attachment description | Original inline editor saves through the media endpoint; published attachment description verified independently. |
| Poll creation and voting | Original composer creates options/duration; another account's poll is voted on through original controls; server vote and displayed result checked. Multiple choice and expiration remain open. |
| Favourite/boost and undo | Original controls exercised and server state checked independently. |
| Search, profile and relationships | Current search reaches original profile; follow/unfollow, mute/unmute, block/unblock verified with server relationships. Hashtag results need explicit coverage. |
| Pagination and large IDs | Home pagination uses actual HTTP and 18-digit IDs above Number.MAX_SAFE_INTEGER. |
| Notifications and polling | A second account's favourite and new local post arrive without reload. Other/new notification types, federated/hashtag/list/direct refresh need dedicated cases. |
| Failed writes | Revoked token preserves the original draft and displays its error notice. Rate limits, offline recovery and empty states remain open. |
| Pin, move, unpin columns | Original controls and order persist across reload through account-scoped local settings. |
| Emoji and keyboard controls | Original emoji picker inserts into the composer; Hotkeys route opens. Custom emoji and all shortcuts remain open. |
| Instance navigation | Active settings, profile and footer links point to the selected instance; hidden directory links are also qualified. |
| Reports, follow requests, followers/favourites lists, rich embeds | Original screens present; workflow validation remains open. The private embed endpoint still needs adaptation. |
| Streaming, push and sounds | Not enabled. Polling is the current fallback and does not fully handle remote edits/deletions. |
| Preservation | Full original tree retained, all original styles unchanged, every patch documented. Screenshots are review artifacts, not cross-platform pixel baselines. |

Sprint 05 supplies a tested daily-use candidate. Its release gate remains open
until the remaining rows are resolved or explicitly accepted as limitations.
Do not describe mock coverage as proof of complete live-server compatibility.

Current-server API differences, adapter fixes and deprecated endpoints are listed
in [CURRENT_SERVER_AUDIT.md](CURRENT_SERVER_AUDIT.md).
