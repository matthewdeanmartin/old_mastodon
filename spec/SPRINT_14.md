# Sprint 14 — remaining historical workflows

Status: planned. Prioritize failures discovered during [Sprint 13](SPRINT_13.md).

## Outcome

Make the remaining original media, conversation, list and timeline workflows usable
against current APIs. Keep each version's original capabilities and screens; where
a capability belongs to the server or did not exist in that baseline, provide the
appropriate selected-instance handoff instead of introducing a later UI.

## Work items

### 14.1 — establish the version-by-version gaps

Audit the actual copied routes, actions and components before implementation. Extend
the existing [v1](../ops/V1_FEATURE_MATRIX.md), [v2](../ops/V2_FEATURE_MATRIX.md) and
[v3/v4](../ops/V3_V4_FEATURE_MATRIX.md) matrices with the workflows below. Classify
each as original and working, original and broken, not in the baseline, server-only,
or untested. A hidden control or passing build is not a completed workflow.

### 14.2 — media processing, viewing and OCR

- Exercise the original audio/video upload and viewing controls where present:
  asynchronous processing, attachment metadata, descriptions, removal, failure,
  cancellation and delayed completion. Preserve opaque IDs and draft contents.
- Verify galleries, playback, sensitive-media reveal, keyboard dismissal and
  return to the same route. Ensure old media response fields do not corrupt the
  composer and a failed upload cannot attach an unusable item.
- Validate OCR only in versions whose original UI supports it. Check Pages worker,
  WASM and language-data paths, visible loading/failure behavior and cleanup.
  Existing English OCR assets do not establish OCR support for every UI locale;
  record the supported OCR languages explicitly.
- For unsupported media or server-only processing, retain an explicit instance
  link and explain the outcome through the original error surface or existing
  adapter notice. Do not create substitute media screens.

### 14.3 — conversations and list contents

- In versions that originally expose conversations, cover loading, unread/read
  behavior, replies, pagination and available removal controls. Verify the actual
  recipient/visibility payload through the mock; an interface label alone does
  not prove a message's audience.
- Extend existing list CRUD/membership coverage to list timeline contents. Check
  updates after membership changes, empty states, pagination, refresh, permissions
  and a list that has been deleted or become inaccessible.
- Confirm these routes survive Pages refresh and browser Back, use the selected
  instance and do not mix account data after a session change.

### 14.4 — stream combinations and missed changes

- Cover applicable list, hashtag, media-only, local and remote/public subscription
  combinations through the original adapters. Assert both inclusion and exclusion
  of posts, so filtering bugs cannot pass merely because one expected row exists.
- Verify permissions/disabled streams, reconnect, column pin/unpin/reopen and
  logout. Subscription cleanup must prevent late events or fallback timers from
  updating a closed column or previous session.
- Define and implement a bounded reconciliation strategy for edits/deletions
  missed while offline. State which loaded/visible statuses it reconciles and
  how a user refreshes anything outside that scope. Avoid unbounded history scans,
  repeated write requests or interpreting a transient fetch failure as deletion.
- Preserve ordering and uniqueness across REST snapshots, streaming updates and
  delayed write acknowledgements. Extend the existing race regressions rather
  than weakening assertions to hide duplicate rows or stale content.

## Test evidence

Use the pinned sibling mastodon_mock for real HTTP, OAuth, persistence and event-bus
workflows. Read [STREAMING.md](../ops/STREAMING.md) before extending the harness.
Label fault-injection/conformance fixtures separately from native mock behavior.
If the mock cannot produce a required workflow, document the gap and proposed
extension or pin update; do not claim a client fixture proves server behavior or
silently modify the sibling repository.

For each implemented workflow, cover a successful path, its material failure or
recovery path, and the expected API payload or persisted result. Exercise changed
controls in Chromium and Firefox, and capture desktop/mobile screenshots where
layout or media presentation changes. Use existing meaningful regressions rather
than tests that only repeat implementation details.

## Acceptance and deliverables

- Every workflow in scope has a per-version result and supporting evidence. Missing
  historical capabilities are clearly identified; unsupported functionality is
  not represented by a working-looking inert control.
- Media and conversation operations preserve drafts, intended visibility and
  current-instance routing. List membership changes affect the displayed timeline.
- Stream combinations filter correctly and clean up. Missed-change reconciliation
  has a tested, documented boundary and a usable refresh path beyond it.
- Updated feature matrices and streaming/media runbooks identify remaining gaps.
  Original source preservation and the existing four-version regression suite pass.

Run `npm run build`, `npm test`, the affected Firefox cases,
`npm run verify:upstream` and `npm run report:compatibility`. Record new test commands
in the relevant runbooks. Keep automated writes on the mock unless the owner has
explicitly authorized specific live-account actions.

No v5 UI, new translation authorship, baseline upgrades, rebranding or shared-runtime
refactor is included. Commit, push and deployment remain separate owner actions.

Next: [Sprint 15](SPRINT_15.md), only after its extraction gate is satisfied.
