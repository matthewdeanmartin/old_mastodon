# Compatibility reports and update procedure

Run from the repository root with the pinned npm dependencies. Reports are local,
ignored artifacts; no command commits, pushes, upgrades a dependency or changes a
baseline. CI runs the offline inventory after the full test suite.

For untagged upstream fixes, run `npm run check:backports`. The
[stable branch reviews](UPSTREAM_UPDATES.md#stable-branch-reviews) record
the exact commits examined and how to resume from them.

```bash
npm run report:compatibility
npm run report:compatibility -- --instance=https://mastodon.social --out=artifacts/server-before.json
# After an API change, compare a second report:
npm run report:compatibility -- --instance=https://mastodon.social --previous=artifacts/server-before.json --out=artifacts/server-after.json
# Review a possible baseline using the local reference Git checkout:
npm run report:compatibility -- --candidate=v1:v1.6.0 --out=artifacts/candidate.json
```

The last command is an example comparison, not a recommendation to downgrade.
Use `--reference=PATH` for a different reference checkout. The candidate is resolved
to an exact commit and its frontend/dependency/license diff is recorded. Nothing
is checked out, merged, deleted or copied. V1 already uses 1.6.1.

Reports contain each baseline commit, original-file preservation counts, patch
reasons/hashes, per-version adapter hashes and active npm/Actions lock hashes.
Missing files, added files inside original trees or unrecorded/stale patch entries
fail the inventory. Endpoint prefixes are a source inventory: they include dormant
upstream code and do not certify runtime support for every endpoint.

An optional instance probe performs only credential-free public GETs: v1/v2
instance, rules and custom emoji. It records HTTP status, server version,
configuration and streaming URL, excluding volatile usage counts and user data.
Network failures are recorded and fail the command. HTTP errors remain explicit
probe results for review; an older server lacking v2 instance is not automatically
an unsupported server. Reports compare stable capability/source/lock fields,
excluding timestamps and Git working-tree status.

## Bot runbook

1. Capture Git status and preserve owner changes. Read the current feature matrix.
2. Generate a report; compare with the last accepted report. Public probes require
   no account credentials. Never include access tokens in report arguments/files.
3. Verify immutable snapshots with `npm run verify:upstream` using the reference
   checkout. Use `node scripts/source-diff.mjs` and the patch manifest for edits.
4. Reproduce API breakage against mastodon_mock. Distinguish native mock behavior
   from fault fixtures and the documented streaming bridge.
5. Fix each affected version's boundary independently. Keep original styles and
   screens. Add focused behavior coverage, then build all four and run `npm test`.
6. Run the Firefox acceptance subset, review images, audit dependencies, and check
   workflow locks/actionlint/zizmor when workflow changes are involved.
7. Produce a local proposal with before/after reports and remaining limitations.
   Baseline changes, commits, pushes and deployment require explicit owner requests.

Automated diff reports and regressions are worthwhile. Automatic upstream UI
rebases are not: a moving historical interface defeats the preservation goal.
See [the extraction assessment](SERVICE_LAYER_ASSESSMENT.md) for the next decision.
