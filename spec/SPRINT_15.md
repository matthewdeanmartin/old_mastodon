# Sprint 15 — Mastodon 4.3 and 5.x baselines

Status: done locally (2026-12-01): 4.3.23 runs as v4.3 and the 5.0 beta as v5.
Browser acceptance is Sprint 17. Owner decisions, 2026-12-01:

- Add them after Sprints 13 and 14, as new picker entries. v4 stays at 4.0.15.
- Use the highest 4.3.x patch tag, not 4.3.0. 4.3 is the first release with
  Mastodon's 2024 visual redesign.
- Use the latest 5.x release tag.
- Look up both tags at import time from the Mastodon repository's tags. Don't
  guess them. Record them in `sources.json`. As of the local reference checkout
  (10 Nov 2026) these are v4.3.23 and v5.0.0-beta.1; 5.0 has no stable release
  yet, and the latest stable is v4.7.5. Recheck before importing.

## Outcome

Two more independent apps, each a copied upstream frontend with its own
adapters, working against the current mastodon.social server, like v1–v4.

These later frontends are largely TypeScript, and their build tooling changed after
4.0 (check each tag for Webpacker, Shakapacker or Vite). Plan the build integration before
importing anything.

## v5 status (2026-12-01)

- Imported v5.0.0-beta.1 (08b05423). `npm run verify:upstream` passes for all
  five snapshots.
- Builds with Vite in its own workspace; see docs/DEVELOPMENT.md.
- A one-off Firefox check against mastodon_mock: sign-in, the 5.0 navigation,
  onboarding, footer with the Old Mastodon section, no page errors or failed
  requests.
- Known gaps, for Sprint 17 or later:
  - Streaming against the mock fails: 5.0 connects to `/api/v1/streaming/`
    (trailing slash, channels sent as messages), which `scripts/mock_streaming.py`
    does not bridge. Real Mastodon servers support it.
  - Fixed: the embed dialog now links to the server instead of calling the
    private `/api/web/embeds` endpoint (v4.3 and v5).
  - Not a gap: push settings only appear after a service-worker push
    subscription, which is never registered here, so `/api/web/push_subscriptions`
    is not called. Links in posts behave as on the server.
  - Minor: the "home feed is being prepared" image loads from `/loading.png` on
    this site's root and is missing; it only appears while a server rebuilds a
    feed.
  - Fixed 2026-12-02: the multi-column switch did nothing in v4.3 and v5. Both
    only allow multi-column when the server's `initialPath` tag names a deck
    path; `main.jsx` now writes it (signed-in only, as the server did), and the
    "Open in advanced web interface" banner reloads the hash route as `/deck/...`.
  - Default layout is single-column, like 5.0 itself; the Old Mastodon line
    offers multi-column.

## v4.3 status (2026-12-01)

- Imported v4.3.23 (efb25b6a), including its Yarn patch file; verified.
- Own Yarn workspace; built with esbuild (`scripts/build-v43.mjs`) because
  Webpack 4 does not run cleanly on current Node.
- One-off Firefox check against mastodon_mock: sign-in, home timeline, composer,
  navigation and the footer with the Old Mastodon line; no page errors or failed
  requests. Streaming has the same mock limitation as v5.
- Patches are listed under `v4.3` in `ops/frontend-patches.json`.

## Later, not in this sprint

Running the 5.x interface against older 4.x servers, for people whose server
hasn't upgraded. That needs explicit handling of 5.x features the server lacks:
a link to the server or a clearly disabled control, never a control that
silently does nothing. Write a separate spec when the owner wants it.

Next: [Sprint 16](SPRINT_16.md), transport extraction across all six apps.
