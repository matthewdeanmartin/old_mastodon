# Sprint 17 — integration tests and release acceptance

Status: planned. Deliberately last (owner decision, 2026-12-01). Earlier sprints
use the build and Node unit tests. They don't extend or rely on the Playwright
suite.

## Scope

- Run the existing Playwright suite against the pinned mastodon_mock in
  **Firefox only** (`PLAYWRIGHT_BROWSER=firefox`). Fix or update tests broken by
  Sprints 13–16, and add the 4.3 and v5 apps. Extend `scripts/mock_streaming.py`
  for 5.0's `/api/v1/streaming/` connection.
- Update the many browser tests that check text rewritten on 2026-12-01 (the
  "Visit your server for that" hint, the removed bottom bar and layout
  paragraph, the landing page, session errors). Check that the full-screen
  layout fills the window now that the bottom bar is gone, and that the
  compact "Old Mastodon" line works in each version's footer.
- Browser checks deferred from earlier sprints:
  - **Session isolation:** login, logout, expiry, switching account or instance,
    concurrent tabs and version switching.
  - **Language:** persistence, English fallback, Russian plurals, RTL, and the
    picker on narrow screens.
  - **Current-server adapters:** the fixes from Sprint 14, including delayed media
    processing, `supported_types[]` notification fallback text (needs a 5.0
    server or a mock that returns `fallback`), v2 instance streaming discovery,
    and translated adapter labels on the sign-in screen and footer.
- Owner live acceptance on mastodon.social in Firefox, per version: login, read
  timelines, navigation, preferences, server links, logout. Record the browser,
  version, date and any failures in `ops/HARDENING.md`. Live writes need an
  explicitly authorized test account and named actions. Never record tokens or
  private content.
- Release record: candidate revision, test results, known limitations, and the
  previous Pages revision for rollback (see `ops/DEPLOY.md`). Deployment needs
  the owner's instruction.

## Validation

```bash
npm ci
npm run build
PLAYWRIGHT_BROWSER=firefox npm test
npm run verify:upstream
npm run report:compatibility -- --instance=https://mastodon.social
```
