# Compatibility hardening candidate

Sprints 10–12, 2026-12-01, with the owner's subsequent language-support request.
The owner committed and pushed the streaming/list-race fixes as 588d539; its Pages
build and deployment succeeded. The language implementation and final acceptance
notes are a subsequent working change. Authenticated live-account acceptance
remains separate. All four original applications and styles are retained.

## Behavior

- Authenticated streaming, reconnection and cancellable polling fallback run
  independently in all four apps. See [STREAMING.md](STREAMING.md) for recovery
  limits and the exact mock-server adaptations. V1 queues a requested catch-up
  behind an in-flight page request when a column reopens; live arrivals cannot
  move that queued request past the missing posts.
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

## Interface languages

The original catalogs are active: v1 has 31 locales, v2 56, v3 85 and v4 88.
The Language selector is on the sign-in page and in the application footer.
A saved choice for this frontend/browser takes precedence over the browser's
ordered language preferences; English is the final fallback. Browser preference
removes the override. Regional matching and the original RTL styles are supported.
Selection changes reload the original application after loading its locale data.

Interface language is separate from posting language and the server's private web
settings. Original catalogs retain their historical translation coverage. New
port-specific labels still need translation; the owner requested a handoff rather
than new translations. See [TRANSLATION_HANDOFF.md](TRANSLATION_HANDOFF.md) for the
exact files, 15 malformed historical entries, and v3/v4 formatting gaps in sa,
szl and tai. Malformed/empty entries use English fallback without changing the
copied sources. Failed language assets fall back to English with a visible retry
control and retain the login.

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

## Verification record — 2026-12-01

- All four applications build. Node tests: 20 passed. Full Chromium suite:
  137 passed, including OAuth, original workflows, server handoffs, layout
  switching, stream recovery and the delayed-page catch-up regression. Firefox
  acceptance subset: 59 passed (hardening, locales, restored layouts, server
  handoffs and streaming). After the final script/region matching adjustment,
  all 20 Node tests and the 16 language cases in each browser passed again.
- All 260 emitted locale packs load and their formatting data works. Russian
  one/few/many plural rules are checked. Russian and Arabic screenshots were
  reviewed; the original RTL presentation is retained. New labels and incomplete
  historical translations are explicitly covered by the translation handoff.
- The list-write regression failed against all four original reducers before the
  deduplication patch. The delayed-page v1 regression also failed before its fix;
  reopening/reconnection then passed repeated Firefox runs.
- Upstream verification: 12,737 frozen snapshot files match their pinned commits.
  Original frontend preservation: v1 311/348 files unchanged, v2 517/546,
  v3 664/696, v4 689/729. Every changed file has a patch-manifest reason; none is
  missing. The adapters sit outside those original trees.
- npm audit reports zero known dependency vulnerabilities. Actionlint, pinned
  Actions lock verification and zizmor pass. No dependencies or action pins were
  upgraded in this batch.
- Credential-free mastodon.social probes return 200 for both instance endpoints,
  rules and custom emoji. The published selector and v1–v4 entry URLs return 200.
  These checks do not establish authenticated live-account compatibility.

## Remaining release work

Public metadata probes are not account acceptance. The owner still needs to check
login, existing account data, switching layouts and daily workflows against the
actual instance. Record browser, version, failures and any explicitly authorized
test writes using API_COMPATIBILITY.md's procedure. WebKit, wider media/OCR
coverage, missed remote-edit reconciliation and less common stream combinations
remain open. Do not claim complete API parity or silently advance baselines.

## Referrer policy

Every version's page uses `strict-origin-when-cross-origin` (the browser
default). Other sites receive only `https://matthewdeanmartin.github.io`, never
the path or query, so OAuth codes and hash routes are not shared. `no-referrer`
was used until 2026-12-02 but broke embedded YouTube players in post cards:
YouTube refuses to play embeds that arrive without a referrer.
