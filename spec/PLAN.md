# Historical Mastodon on GitHub Pages

## Decision

Ship four independently adapted upstream frontends at `/old_mastodon/v1/`
through `/old_mastodon/v4/`. Preserve upstream components, styles and behavior.
Do not start with a replacement client or a shared API service. No v5.
The root offers a version picker; every app offers a way back to it.
Account administration and other server-only functions link to the selected
instance. Default instance: mastodon.social; instance selection remains possible.

## Source candidates

| Label | Candidate | Reason |
| --- | --- | --- |
| v1 | v1.6.1 | Last stable v1 tag in the reference checkout |
| v2 | v2.9.4 | Last stable v2 tag in the reference checkout |
| v3 | v3.5.19 | Last stable v3 tag in the reference checkout |
| v4 | v4.0.15 | Patched original v4.0 interface, avoiding later v4 redesigns |

These are candidates, not claims of bug-free releases. Keep exact commits in
sources.json. Review release notes and compare screenshots before declaring a
candidate the baseline. A security patch release is preferable to a .0 release
when it retains the intended UI. Preserve upstream license and attribution.

## Phases and completion gates

The concrete execution plan is now [SPRINTS.md](SPRINTS.md). The first published
preview did not satisfy UI preservation; restoring the copied applications takes
priority over expanding those preview shells.

1. **Source foundation (started):** import frontend trees and build references
   from pinned commits; retain original yarn locks as historical evidence, not
   as approval to run obsolete dependencies. Add provenance verification.
2. **v1 vertical slice:** modern static build around original React components;
   replace Rails data-props and initial-state injection; instance OAuth with
   state validation and PKCE where supported; instance-qualified API URLs;
   Pages-safe routing, asset paths and callback. First demonstrate login,
   authenticated home timeline and logout. Then thread, profile, search,
   pagination, notifications, compose/reply, media/alt text, CW/visibility,
   favourite, boost, follow, mute and block. Preserve original UI controls.
3. **v2:** repeat independently, including polls and original layout choices.
4. **v3:** repeat independently, including bookmarks and supported lists.
5. **v4:** repeat independently using the selected v4.0 baseline. Each frontend
   must handle newer status types safely or offer an instance link.
6. **Pages release:** root picker and in-app switcher; reproducible dependency
   locks; SHA-pinned Actions plus generated/verified actions.lock if supported
   by the official tooling; actionlint and zizmor; build/test jobs without write
   credentials; separate manually dispatched deployment with minimal permissions.
7. **Compatibility and operations:** recorded browser checks against current
   mastodon.social, contract fixtures and documented instance fallbacks; complete
   ops runbooks. Test writes only with an explicitly authorized test account.
8. **Later refactor:** only after all four pass the same acceptance matrix,
   extract common transport/auth/data behavior incrementally. Keep UI snapshots
   and contract tests to detect accidental convergence of historical interfaces.

## Implementation risks to resolve in phase 2

Progress: four independent React/Redux entry points build with esbuild and Dart
Sass. Each version uses its own original components/styles with explicit static
hosting adaptations. OAuth/state/PKCE, tab-local sessions, logout, pagination,
expired-session recovery and instance links are implemented. All 21 Playwright
tests pass against the sibling mastodon_mock. The explanatory picker includes
the planned rebranding notice. Pages automation, action locks and security checks
are implemented. These are vertical slices, not the full upstream interfaces;
composer and other screens remain pending. No live-account test yet.

v1 assumes same-origin Axios calls, `/web` BrowserRouter routing, Rails-provided
initial state, and legacy service-worker/push registration. Its original build
uses node-sass. Replace those boundaries explicitly; never run upstream lifecycle
scripts blindly (package.json includes a postversion push command).
Verify current OAuth/CORS and streaming behavior against official API docs and
the live instance before selecting the browser-only auth implementation. Do not
bundle a confidential client secret. Avoid service workers until subpath and
cross-version cache isolation are tested.

## Acceptance for every version

Build from a clean checkout using locked dependencies. Test subpath refresh,
OAuth failure/cancel/logout, rejected API calls, expired sessions, rate limits,
pagination, content sanitization, media, keyboard use and narrow viewports.
Do not present a fixture or static screenshot as a working live client.
Record automated results separately from live account results. Changes remain
uncommitted and unpublished until the owner explicitly requests those actions.
