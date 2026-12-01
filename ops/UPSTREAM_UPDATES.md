# Preserve the interface; maintain compatibility

The baselines in sources.json are historical source choices, not versions to
continually advance. v1 already uses 1.6.1. Its UI does not need to track modern
Mastodon releases. The active maintenance target is today's server API.

Generate source/capability comparisons with `npm run report:compatibility`.
See [the automation runbook](MAINTENANCE_AUTOMATION.md) for public probes, baseline
candidate diffs and before/after reports. Nothing is automatically updated,
committed or published.

## What a future bot can do

1. Read sources.json and the per-version SOURCE.json files. Verify original bytes
   with `npm run verify:upstream` against a full Mastodon reference checkout.
2. If considering a replacement baseline, resolve both tags to exact commits and
   review `git -C ../REFERENCE/mastodon diff OLD_SHA NEW_SHA -- app/javascript`.
   Include upstream release notes, dependency changes, license changes and visual
   differences in a local proposal. Never silently advance a tag in sources.json.
3. Compare a copied adaptation to its source with
   `node scripts/source-diff.mjs v2` and
   `git diff --no-index upstream/v2/app/javascript apps/v2/frontend`.
   Exit 1 here means differences were found. Review frontend-patches.json for
   the reason for every modified original file.
4. For routine API changes, fix apps/vN/session.js, main.jsx or the explicit
   API/settings/navigation/streaming adapters, leaving upstream/ untouched. Add a regression test
   against mastodon_mock and run the complete four-version browser matrix.
5. Validate clean builds, account-error recovery, sanitizer behavior, Pages paths,
   OAuth redirects, and screenshots. Record a real-instance smoke test separately
   because mock OAuth is permissive. Follow API_COMPATIBILITY.md.

## Is automatic upstream rebasing worthwhile?

Usually no. These release lines are old, and newer UI changes defeat preservation.
Diff generation and testing are useful automation; automatic merging is not.
Cherry-pick a justified security or correctness fix after review, or change a
baseline only when its specific bug cannot reasonably be fixed at the boundary.

There is intentionally no shared runtime service layer yet. Duplicate adapters
must receive equivalent security fixes and pass the same acceptance tests.
The build toolchain and tests may be shared without merging the independent apps.

## Current adaptation inventory

Each release has a full editable copy of app/javascript under apps/vN/frontend.
Use `node scripts/source-diff.mjs` to list changes relative to the immutable
snapshot; use `git diff --no-index` on the two directories to inspect those edits.
All four versions mount their original applications.
See V1_PORT.md, V2_V3_PORT.md and V3_V4_FEATURE_MATRIX.md for the exact boundaries and spec/SPRINTS.md
for progress. Original public assets have the same pinned commit provenance.

Historical yarn locks are evidence, not executable dependency policies. The root
package-lock.json is the active build lock. No upstream lifecycle scripts run.
The original source's dependency assumptions are handled by the build compiler;
there are no hidden textual source rewrites during compilation.
