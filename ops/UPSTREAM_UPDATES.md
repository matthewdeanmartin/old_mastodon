# Preserve the interface; maintain compatibility

The baselines in sources.json are historical source choices, not versions to
continually advance. v1 already uses 1.6.1. Its UI does not need to track modern
Mastodon releases. The active maintenance target is today's server API.

## What a future bot can do

1. Read sources.json and the per-version SOURCE.json files. Verify original bytes
   with `npm run verify:upstream` against a full Mastodon reference checkout.
2. If considering a replacement baseline, resolve both tags to exact commits and
   review `git -C ../REFERENCE/mastodon diff OLD_SHA NEW_SHA -- app/javascript`.
   Include upstream release notes, dependency changes, license changes and visual
   differences in a local proposal. Never silently advance a tag in sources.json.
3. Compare a copied adaptation to its source with
   `git diff --no-index upstream/v4/app/javascript/mastodon/components/status_content.js apps/v4/status-content.jsx`.
   Exit 1 here means differences were found. v2 and v3 have equivalent files.
4. For routine API changes, fix apps/vN/session.js, main.jsx or the explicit
   standalone boundaries, leaving upstream/ untouched. Add a regression test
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
The v1 original application is mounted; v2–v4 are still awaiting restoration.
See V1_PORT.md for the exact boundary adapters and spec/SPRINTS.md for progress.

Historical yarn locks are evidence, not executable dependency policies. The root
package-lock.json is the active build lock. No upstream lifecycle scripts run.
The original source's dependency assumptions are handled by the build compiler;
there are no hidden textual source rewrites during compilation.
