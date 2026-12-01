# old_mastodon

Historical Mastodon frontends adapted for GitHub Pages and current instances.

The original v1 application is published on Pages. The local v2 and v3 candidates
now mount their complete copied upstream applications, including their original
composer, navigation, dialogs and single-column/advanced layouts. V4 still uses
the earlier login/home-feed scaffold and awaits restoration.

Work follows [the restoration sprints](spec/SPRINTS.md). See the
[v1 feature matrix](ops/V1_FEATURE_MATRIX.md), [v2 feature matrix](ops/V2_FEATURE_MATRIX.md)
and [v2/v3 port details](ops/V2_V3_PORT.md) for tested workflows and release gaps.
These are compatibility candidates, not complete claims of live-server parity.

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
Run `python -X utf8 scripts/import-runtime-assets.py` to import v2/v3 public
emoji, sounds and v3 English OCR data from those same pinned commits.

Hosting: `https://matthewdeanmartin.github.io/old_mastodon/`, with a root
picker and `v1/` through `v4/` subpaths. See [deployment](ops/DEPLOY.md) and
[future updates](ops/UPSTREAM_UPDATES.md). Rebranding is planned, not implemented.

Mastodon source is copyright its original contributors and distributed under
the GNU Affero General Public License v3; see [LICENSE](LICENSE) and the retained
per-version licenses. Preserve source notices and provide corresponding source
links in the deployed apps. This is an independent project.
