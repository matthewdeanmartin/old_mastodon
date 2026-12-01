# Sprint 16 — incremental transport extraction

Status: planned, after [Sprint 15](SPRINT_15.md) adds the 4.3 and 5.x apps (owner decision,
2026-12-01), so the transport is combined once for all six apps.

## Outcome

Maintain one tested WebSocket transport implementation while preserving all
independent applications and their version-specific adapters. This
is a behavior-preserving refactor, not the start of a replacement shared UI.

## Entry gate

Review [Sprints 13](SPRINT_13.md) and [14](SPRINT_14.md), the current feature matrices,
and [SERVICE_LAYER_ASSESSMENT.md](../ops/SERVICE_LAYER_ASSESSMENT.md). Before extraction:

- The relevant transport/session workflows pass in all six versions, and known
  live-instance failures have been resolved or explicitly documented as accepted
  limitations. An open isolation/reconnect blocker means fix the independent
  adapter first and defer extraction.
- Capture a source/adapter compatibility report, behavior tests, representative
  screenshots and current bundle sizes for comparison.
- Identify actual equivalence and version-specific differences. Matching file
  hashes alone do not prove matching lifecycle requirements.

If the gate is not met, record the blocking cases and next actions. Do not create
a shared client merely to mark the sprint complete.

## Work items

### 15.1 — document the boundary

Specify the transport contract before moving code: selected REST origin,
authenticated streaming discovery, token, channel/parameters, lifecycle callbacks,
incoming frames and an idempotent disposal operation. Preserve the current adapter
exports used by the original actions.

The shared module may own socket creation, handshake timeout, reconnect/backoff,
browser online/offline listeners, generic frame parsing and lifecycle cleanup.
Keep these concerns version-specific:

- Response normalization/sanitization and event-to-action mapping.
- Redux stores, reducers, route/column state and reconnect catch-up behavior.
- Polling callbacks and their original action contracts, including the v1 refresh
  queue and differences between v2 and v3/v4 subscriptions.
- OAuth, session keys, local preferences, locale catalogs and all UI components.

Explicitly define malformed-frame handling, callback order, discovery failures and
whether each disconnect is transient or terminal. Pass context as arguments; do
not introduce a global current account, token or selected instance.

### 15.2 — extract and migrate incrementally

- Put the common transport in a clearly named runtime module outside the original
  frontend trees. Import it through each existing version adapter and bundle it
  into that version's output. No external hosted runtime or cross-tab worker.
- Scope discovery caches by instance origin and connections by subscription.
  Preserve remote WSS validation, permitted loopback development behavior and
  token authentication through the protocol header. Never move tokens into URLs.
- Migrate one adapter at a time and run its behavior suite before migrating the
  next. Keep event normalization at the adapter boundary rather than centralizing
  historical response assumptions.
- Remove superseded duplicate transport code only after all six migrations pass.
  Record the final ownership boundary in [STREAMING.md](../ops/STREAMING.md).

### 15.3 — prove lifecycle and behavior parity

- Add focused transport-contract tests for delayed discovery, handshake failure,
  reconnect, malformed frames, repeated disposal and disposal during connection.
  Assert observable callbacks, network behavior and cleanup rather than private
  function names or timer implementation details.
- Verify that one subscription's failure/disposal does not affect another and
  that changing credentials or instance cannot reuse stale authenticated state.
  No late callback may dispatch into a logged-out or disposed application.
- Run the existing real-mock update/edit/delete, reconnect-gap, polling, filtering,
  column teardown, draft/error and account-switch cases against all six adapters.
  Preserve original recovery timing unless a separately evidenced bug requires a
  change; do not quietly tune behavior during extraction.
- Compare screenshots, preservation reports and bundle output. No source, catalog,
  route or visual convergence is an intended result of this sprint.

## Acceptance and deliverables

- All six apps use the common socket transport through their own adapters, with
  the existing public adapter contracts intact.
- The six-version behavior matrix passes, including the stream
  cases. Credentials remain out of URLs/logs and session/subscription isolation is
  covered by tests.
- There is one transport implementation to maintain, no compatibility branches
  that reference UI/store internals inside it, and no leftover dormant duplicate
  implementations presented as active fallbacks.
- Updated architecture/runbooks explain ownership, failure handling, testing and
  how to revert to the previous independent implementation. Reverting or deploying
  still requires the owner's explicit instruction.
- Record a separate recommendation about possible future OAuth or pure HTTP/locale
  utilities. Do not extract those in this sprint. Preserve the historical catalogs
  and components even if other code becomes shared later.

## Validation and closeout

Run the complete build and `npm test`, the existing browser suite,
`npm run verify:upstream`, and compatibility reports before/after the refactor.
Use the release procedure in ops/DEPLOY.md for any subsequently authorized publication.
Keep this refactor reviewable separately from feature fixes, dependency upgrades,
translations, rebranding and baseline changes. No commits, pushes or PRs are
authorized by this plan.

After this sprint, propose the next three sprints from the observed
remaining gaps; do not assume a full shared service layer is the next step.
