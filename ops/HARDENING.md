# Compatibility hardening candidate

Sprints 10–12, 2026-12-01. The owner committed and pushed the main implementation
as e3f0e0b; its Pages build and deployment succeeded. Subsequent regression fixes
and these acceptance notes remain local until separately committed and published.
Authenticated live-account acceptance remains separate. All four original
applications and styles are retained.

## Behavior

- Authenticated streaming, reconnection and cancellable polling fallback run
  independently in all four apps. See [STREAMING.md](STREAMING.md) for recovery
  limits and the exact mock-server adaptations.
- Quote posts display a selected-server link without rendering nested quoted
  content, which may be blocked, revoked or unapproved. Unknown media types have
  the same handoff; v1 also hands off polls/audio that its original UI cannot
  display. Known original media/poll controls remain.
- Unknown notifications display their type, actor and a server-notifications link.
  Missing desktop-notification translations no longer throw. Known types retain
  their original UI. API and stream HTML use the same sanitizer.
- The main API adapter records Retry-After (seconds or HTTP date) on a 429 and
  rejects premature requests locally until the deadline. Missing Retry-After uses
  sixty seconds. OAuth/bootstrap and legacy media-upload helpers remain separate.
  The original
  error surface explains the delay. Writes are never automatically retried; drafts
  survive rate limits and offline failures for explicit resubmission.
- Delayed successful favourite/bookmark/pin responses cannot duplicate an item
  already returned by a list fetch. This race caused a prior Linux Pages test
  failure; a deterministic regression reproduces it against the original reducers.
- Original follow-request authorization/rejection works in all four versions.
  Original list membership add/remove and persistence works in v2–v4.

The [quote documentation](https://docs.joinmastodon.org/entities/Quote/) describes
approval states; this client delegates quote interactions to the server instead
of adding a later-generation quote UI.

## Single column and multi-column layouts

V1 has its original column deck and responsive mobile tabs. V2–v4 have both
original layouts. Their local default is advanced/multi-column; this was a port
choice, not a reading of the account's server-side web setting.

In v2–v4, open **Getting started** and use **Layout on this device → Switch to
single column** in the navigation footer. In single-column mode the same footer
offers **Switch to multi-column**. The bottom application bar still has the older
**Use single-column layout / Use advanced layout** controls. Small screens use the
original responsive presentation regardless of the desktop layout choice.

The choice is saved locally by frontend version, instance and account. It persists
across reloads in that browser, but changing it does not modify mastodon.social.
The server's “Enable advanced web interface” checkbox belongs to its own web app;
it is absent from the documented public
[preferences API](https://docs.joinmastodon.org/methods/preferences/). Reading or
writing its private Rails web settings is outside this static client.

## Acceptance commands

```bash
npm ci
npm run build
npm test
npx playwright install firefox
PLAYWRIGHT_BROWSER=firefox npx playwright test restored-applications streaming server-handoffs hardening
npm run verify:upstream
npm run report:compatibility -- --instance=https://mastodon.social
```

The real mock handles ordinary HTTP, OAuth, relationship and streaming workflows.
Its fault API supplies newer payloads/429s. Explicit WebSocket conformance fixtures
cover malformed frames, sanitizer behavior and unknown event payloads. Those are
separate from native event-bus delivery tests.

## Remaining release work

Public metadata probes are not account acceptance. The owner still needs to check
login, existing account data, switching layouts and daily workflows against the
actual instance. Record browser, version, failures and any explicitly authorized
test writes using API_COMPATIBILITY.md's procedure. WebKit, wider media/OCR
coverage, missed remote-edit reconciliation and less common stream combinations
remain open. Do not claim complete API parity or silently advance baselines.
