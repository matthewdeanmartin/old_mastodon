# Sprint 14 — work against the current server

Status: 14.1 and 14.2 done locally (2026-12-01), uncommitted. Results are in
[CURRENT_SERVER_AUDIT.md](../ops/CURRENT_SERVER_AUDIT.md). 14.3 is open for
problems the owner reports. Trimmed by the owner on 2026-12-01.

## Goal

Each old interface works against the Mastodon version that mastodon.social runs
now (5.x in 2026). The goal is not to give old interfaces newer features. Where
the current API differs from what an old frontend expects, fix it in that
version's adapter (`api.js`, `compatibility.js`, `media.mjs` and similar), never
in the copied upstream source unless a patch is unavoidable and recorded in
`ops/frontend-patches.json`.

Out of scope:

- Adding later Mastodon features to older versions.
- Reconciling edits and deletions missed while offline. The original apps didn't
  do it either; reloading the page is the refresh path.
- Exhaustive per-workflow test matrices. Browser and live acceptance is
  [Sprint 17](SPRINT_17.md).

## 14.1 — API differences audit

For each version, list the endpoints and response fields its copied frontend
uses, and compare them with the current Mastodon API documentation and changelog.
Record each difference in that version's feature matrix as one of:

- already handled by an adapter;
- needs an adapter fix;
- server-only, so it gets a link to the user's server;
- harmless (for example an extra field the old code ignores).

Start with the differences most likely to break daily use:

- **Media uploads.** Current servers process large media in the background:
  `POST /api/v2/media` returns 202 with a null `url` until processing finishes.
  Check what each version calls and how it handles that.
- Endpoints removed or deprecated since each baseline (for example older
  search, direct-timeline, and filter endpoints).
- Response shapes the old code reads that have changed.

## 14.2 — adapter fixes

Fix the "needs an adapter fix" items, smallest change first. Add a Node unit test
when the fix is pure data handling (as `tests/unit/media.test.mjs` does).

## 14.3 — owner-reported problems

Fix problems the owner reports from daily use, at higher priority than the
audit list.

## Validation

```bash
npm run build
node --test tests/unit/*.test.mjs
```

Next: [Sprint 15](SPRINT_15.md), Mastodon 4.3 and 5.x baselines.
