# Sprint 15 — Mastodon 4.3 and 5.x baselines

Status: proposed. Needs a detailed plan before importing. Owner decisions,
2026-12-01:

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

## Later, not in this sprint

Running the 5.x interface against older 4.x servers, for people whose server
hasn't upgraded. That needs explicit handling of 5.x features the server lacks:
a link to the server or a clearly disabled control, never a control that
silently does nothing. Write a separate spec when the owner wants it.

Next: [Sprint 16](SPRINT_16.md), transport extraction across all six apps.
