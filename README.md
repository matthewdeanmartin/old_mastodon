# old_mastodon

Historical Mastodon frontends adapted for GitHub Pages and current instances.

All four versions now mount their complete copied upstream applications, with
their original composers, navigation, dialogs and styles. V2–v4 retain their
single-column and advanced layouts. Each version has independent adapters.
Live streaming has reconnect and polling fallback. V2–v4 expose a local layout
switch in Getting started/the navigation footer; the server's own advanced-web
checkbox does not control this client. See [layout and hardening notes](ops/HARDENING.md).

Work follows [the restoration sprints](spec/SPRINTS.md). See the
[v1 matrix](ops/V1_FEATURE_MATRIX.md), [v2 matrix](ops/V2_FEATURE_MATRIX.md),
[v3/v4 matrix](ops/V3_V4_FEATURE_MATRIX.md) and
[server-only handoffs](ops/SERVER_HANDOFFS.md). Current changes are local candidates;
mock coverage is not a claim of complete live-server parity.
Use [compatibility reports](ops/MAINTENANCE_AUTOMATION.md) to compare API and source
changes without rebasing or merging the historical UIs.

Run `npm ci`, `npm run build`, then `npm run serve`; open
http://127.0.0.1:4187/old_mastodon/v1/ . Browser tests use Playwright and the sibling
mastodon_mock server. See [local development](ops/LOCAL_DEVELOPMENT.md).

The four independent source baselines are v1.6.1, v2.9.4, v3.5.19 and v4.0.15,
displayed as v1–v4. Exact commits are recorded in [sources.json](sources.json).
`upstream/` contains untouched frontend source, original dependency locks and
build references. Do not install or run those historical packages directly.
Adaptations live separately under `apps/v1` through `apps/v4`.

Verify imported bytes against a local Mastodon Git checkout:

```sh
node scripts/verify-upstream.mjs ../REFERENCE/mastodon
```

For a fresh import only, use `node scripts/import-upstream.mjs <checkout>`.
The importer refuses to overwrite existing snapshots and verifies tag commits.
Run `python -X utf8 scripts/import-runtime-assets.py` to import v2–v4 public
emoji/sounds and v3/v4 English OCR data from those same pinned commits.

Hosting: `https://matthewdeanmartin.github.io/old_mastodon/`, with a root
picker and `v1/` through `v4/` subpaths. See [deployment](ops/DEPLOY.md) and
[future updates](ops/UPSTREAM_UPDATES.md). Rebranding is planned, not implemented.

Mastodon source is copyright its original contributors and distributed under
the GNU Affero General Public License v3; see [LICENSE](LICENSE) and the retained
per-version licenses. Preserve source notices and provide corresponding source
links in the deployed apps. This is an independent project.
