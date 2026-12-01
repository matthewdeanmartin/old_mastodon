# Development and project notes

The maintainer notes that used to be in the README. For hosting your own copy, see
[SELF_HOSTING.md](SELF_HOSTING.md).

## Status

All four versions mount their complete copied upstream applications, with their
original composers, navigation, dialogs and styles. V2–v4 keep both their
single-column and advanced (multi-column) layouts. Each version has its own
adapters. Live streaming reconnects and falls back to polling. V2–v4 have a local
layout switch in Getting started or the navigation footer. The server's own
advanced-web-interface checkbox does not control this client. See
[layout and hardening notes](../ops/HARDENING.md).

Work follows [the restoration sprints](../spec/SPRINTS.md). See the
[v1 matrix](../ops/V1_FEATURE_MATRIX.md), [v2 matrix](../ops/V2_FEATURE_MATRIX.md),
[v3/v4 matrix](../ops/V3_V4_FEATURE_MATRIX.md) and
[server-only handoffs](../ops/SERVER_HANDOFFS.md). Current changes are local
candidates. Mock coverage does not show full parity with a live server.
Use [compatibility reports](../ops/MAINTENANCE_AUTOMATION.md) to compare API and
source changes without rebasing or merging the historical UIs.

## Local build and tests

```sh
npm ci
npm run build
npm run serve
```

Open http://127.0.0.1:4187/old_mastodon/v1/ . Browser tests use Playwright and the
sibling `../mastodon_mock` server. See [local development](../ops/LOCAL_DEVELOPMENT.md).

## Upstream sources

The four independent source baselines are Mastodon v1.6.1, v2.9.4, v3.5.19 and
v4.0.15, displayed as v1–v4. Exact commits are recorded in
[sources.json](../sources.json). `upstream/` contains untouched frontend source,
the original dependency locks and build references. Do not install or run those
historical packages directly. The adaptations live separately under `apps/v1`
through `apps/v4`.

Verify the imported files against a local Mastodon Git checkout:

```sh
node scripts/verify-upstream.mjs ../REFERENCE/mastodon
```

For a fresh import only, use `node scripts/import-upstream.mjs <checkout>`. The
importer refuses to overwrite existing snapshots and verifies tag commits. Run
`python -X utf8 scripts/import-runtime-assets.py` to import the v2–v4 public
emoji and sounds, and the v3/v4 English OCR data, from the same pinned commits.

See [future updates](../ops/UPSTREAM_UPDATES.md) before adding or advancing a
baseline. Rebranding is planned but not implemented.

## Licensing obligations

Mastodon source is copyright its original contributors and distributed under the
GNU Affero General Public License v3. Keep the source notices and the per-version
licenses, and link the corresponding source from the deployed apps.
