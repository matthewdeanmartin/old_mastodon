# Auditing links in the historical clients

Run this audit when a visitor reports a stale destination or when revisiting a client after a long interval. Start with the version and screen in the report. For a general sweep, take each version in `sources.json` in turn. The shell link checker stops at each client entrance.

## Inventory the destinations

From the repository root, search the version's working source for hard-coded web addresses, routed links and browser navigation. For example, for v4.7 run

```sh
rg -n --glob '!*.lock' --glob '!*.map' --glob '!*.svg' --glob '!**/locales/**' 'https?://|href=|window\.open\(|location\.(assign|replace)\(' apps/v4.7
```

Record the version, screen, visible label, source file and destination. Prioritize user-facing Help, About, privacy, source, profile, preferences and moderation links. Dependency metadata and example URLs in documentation can appear in the search results. Check the rendered control to see which URL it actually uses. For a report about a translated string, search for the affected wording or hostname in that locale as well.

## Exercise the links

1. Build with `npm run build`. Follow [local development](LOCAL_DEVELOPMENT.md) to install the pinned mock server and Playwright browser. Run `npx playwright test tests/e2e/server-handoffs.spec.cjs` for the existing regression coverage of instance-bound links.
2. Use `npm run serve` and open the version under `http://127.0.0.1:4187/old_mastodon/`. Use a test account on an instance you control for links that need a real server. Exercise signed-out and signed-in screens where available. Check context menus, footers, profile controls and links that open in another tab.
3. Open public HTTP links in a browser. Inspect the final URL, HTTP status and page content. A redirect to a generic home page can return 200 and still lose the intended destination. Retry timeouts and rate limits later. Record authentication prompts and bot denials separately from confirmed 404 or 410 responses.
4. For instance-relative links, repeat on a second test origin. Check that the chosen instance, account or post ID survives and that the URL contains no session token. The expected destinations and existing coverage are listed in [server handoffs](SERVER_HANDOFFS.md).

## Record and verify a finding

Record the date, tested version and locale, original URL, final URL or status, expected destination and reproduction steps. Redact credentials and private instance data. Compare the link with the pinned source in `sources.json` to distinguish an original historical reference from an adapter regression. Confirm any proposed replacement against the destination owner's current documentation. For an approved adapter fix, rerun the affected browser test and `npm run verify:upstream` before closing the finding.

## New-tab navigation after an upstream merge

Check post bodies as well as timestamps. A post body can open a thread from a mouse event without rendering an anchor. Use the client hash route for both paths. Profile settings open on the selected instance. Keep canonical post URLs for sharing. The per-version changes to imported files are listed in [the patch inventory](frontend-patches.json).

Build the clients and run `npx playwright test tests/e2e/new-tabs.spec.cjs` against the mock server. The tests open a real second tab, check its version and post ID, and confirm the original tab stays on the timeline. Guest links carry the public server in the query string. Signed-in tabs use the browser's sign-in preference. On sign-out, the shared sign-in adapter adds the server and account ID to a short list in localStorage. Other tabs clear only that account's sessions when they receive the storage event or resume. In the desktop app, new-window requests for the app's own pages open a new app window with the same navigation rules.
