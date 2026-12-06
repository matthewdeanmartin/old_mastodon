# Preserve the interface; maintain compatibility

The baselines in sources.json are historical source choices, not versions to
continually advance. Each one is the last release of its
[release family](../spec/RELEASE_FAMILIES.md), and its UI does not need to track
modern Mastodon releases. The active maintenance target is today's server API.

Generate source/capability comparisons with `npm run report:compatibility`.
See [the automation runbook](MAINTENANCE_AUTOMATION.md) for public probes, baseline
candidate diffs and before/after reports. The reports don't update, commit or
publish anything.

The exception is **v5**, which follows Mastodon's current release line (5.0, 5.1,
6.x…). Upgrade it with the procedure below.

As of December 4, 2026, Mastodon's security policy lists versions below 4.4 as
unsupported and 4.7 as supported. Our v4.7 snapshot stays at v4.7.7. Moving it
to another commit is an upgrade and follows the procedure below. (v4.3 was
retired on 2026-12-06; only its language catalogs remain, as a translation
donor.)
A patch release gets its own tag. Rebuilding our adapters can also change the
client's chunk filenames while the upstream commit stays the same.
[Upstream support policy](https://github.com/mastodon/mastodon/security/policy)

## Stable branch reviews

Run `npm run check:backports` to compare all five clients' review checkpoints
with the official Git branch heads, including untagged commits. Exit 0 means
the recorded heads still match, 1 means a branch changed, appeared or disappeared,
and 2 means the check failed. Each changed head has a compare link with both
endpoints pinned. The check is read-only and runs on demand.

The [checkpoint file](stable-branches.json) records the last upstream SHA
reviewed for each interface. A null checkpoint means the named branch was absent.
`sources.json` continues to identify the source actually shipped.

### December 4, 2026

Checked the six published branch heads against their source pins and inspected
all three post-pin commits. No client backport was required. This review predates
the retirement of v1, v2 and v4.3 (2026-12-06); their rows are kept as a record.

| Interface | Upstream branch | Decision |
| --- | --- | --- |
| v0, v1 | `stable-0.1`, `stable-1.6` | Neither branch was published. Continue watching both names. |
| v2, v4.7, v5 | `stable-2.9`, `stable-4.7`, `stable-5.0` | Heads matched the v2.9.4, v4.7.7 and v5.0.0 pins respectively. |
| v3 | `stable-3.5` | One commit redirected upstream's security support documentation to the current policy. [Upstream diff](https://github.com/mastodon/mastodon/commit/2d6efc80c092401d00881c10e2341fb17d447fac) |
| v4 | `stable-4.0` | One commit made the same documentation change. [Upstream diff](https://github.com/mastodon/mastodon/commit/2267b46c30b80f308a6cee1d4e2cfb00ba159b38) |
| v4.3 | `stable-4.3` | Rails now applies its normal media-description length validation only to local attachments. The other changes cover the ActivityPub regression test, Ruby CI dependencies and the translation workflow runner. Old Mastodon displays remote attachments received from the user's server. Its upload editor still sends local descriptions subject to the same limit. [Upstream diff](https://github.com/mastodon/mastodon/commit/5c4cd8cf3c51d0ba91ce2dfb49c386dd40bfbe7e) |

### Reviewing the next commit

1. Use the two full SHAs in the printed compare link. To inspect the whole range
   in the reference checkout, run the following from this repository in Git Bash,
   setting `branch`, `start` and `tip` to the branch name and those two SHAs.

   ```bash
   git -C ../REFERENCE/mastodon fetch origin "refs/heads/$branch"
   git -C ../REFERENCE/mastodon merge-base --is-ancestor "$start" "$tip"
   git -C ../REFERENCE/mastodon log --reverse --oneline --name-status "$start..$tip"
   git -C ../REFERENCE/mastodon diff "$start" "$tip"
   ```

2. If the ancestry check fails, inspect the divergence before moving the
   checkpoint. If a branch disappears, retain its last reviewed SHA while
   investigating. Review server changes for API effects as well as changes to
   the browser code, assets and dependencies we ship.
3. Apply relevant fixes to the working client, test them, and record edited
   upstream files in [the patch ledger](frontend-patches.json). Add a dated
   decision here for each commit or range, including skipped fixes. Advance
   `reviewedThrough` only through the last fully resolved commit and rerun the
   check to catch any pushes that arrived during the review.

## Upgrading v5 (or v4.7) to a newer Mastodon release

Done for 5.0.0-beta.1 → 5.0.0 on 2026-12-02 (about an hour; 527 upstream files
changed, 13 patches).

The same script also creates a new workspace version from an existing one. v4.7
was made on 2026-12-02 by copying `apps/v5`, `upstream/v5`, its `sources.json`
entry and its patch list to `v4.7`, then running
`node scripts/upgrade-workspace.mjs v4.7 v4.7.7` (two conflicts; the 5.0-only
`footer_links.tsx` patch dropped). Then retarget the copied adapters (session
keys, base path, output folder) and add the version to the build, install,
tests and landing page.

1. Fetch the tag: `git -C ../REFERENCE/mastodon fetch --tags origin`.
2. Run `node scripts/upgrade-workspace.mjs v5 v5.0.0`. It replaces
   `upstream/v5`, copies every unpatched file from the new tag, three-way merges
   each patched file (old upstream → our copy, onto the new upstream), copies
   the new `package.json`, `yarn.lock`, `.yarnrc.yml` and `streaming/package.json`,
   and updates `sources.json`. It lists:
   - **conflicts**: files left with `<<<<<<<` markers. Keep upstream's change
     and re-apply ours. A file we replace entirely (such as `embed_modal.tsx`)
     can simply be rewritten.
   - **patched files removed upstream**: find where the feature moved
     (`grep` for a string it rendered), re-apply the patch there, and rename the
     entry in `ops/frontend-patches.json`.
3. If the new release added paths (for example `.yarn/patches`), add them to the
   version's `paths` in `sources.json`, extract them into `upstream/` and the
   workspace, and keep them committed (see `.gitignore`).
4. `npm run install:v5` uses the Yarn release named in the workspace's
   `package.json`, so a Yarn version change needs no edit.
5. Build and test: `npm run build`, `npm test`, `npm run test:e2e`,
   `node scripts/verify-upstream.mjs ../REFERENCE/mastodon`. Expect a few smoke
   tests to need new names when the interface changes (5.0.0 renamed "Account
   settings" to "Account" and moved the mascot out of the compose column).
6. Check known vulnerabilities in what ships (see SECURITY.md), update the
   README version table, the landing card and `spec/`, then refresh the landing
   preview with `npm run previews`.

## What a future bot can do

1. Read sources.json and the per-version SOURCE.json files. Verify original bytes
   with `npm run verify:upstream` against a full Mastodon reference checkout.
2. If considering a replacement baseline, resolve both tags to exact commits and
   review `git -C ../REFERENCE/mastodon diff OLD_SHA NEW_SHA -- app/javascript`.
   Include upstream release notes, dependency changes, license changes and visual
   differences in a local proposal. Never silently advance a tag in sources.json.
3. Compare a copied adaptation to its source with
   `node scripts/source-diff.mjs v3` and
   `git diff --no-index upstream/v3/app/javascript apps/v3/frontend`.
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
