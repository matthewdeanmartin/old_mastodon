# Sprint 13 — live-instance acceptance and release readiness

Status: planned. This specification does not authorize a commit, push or deployment.

## Outcome

Prepare a release candidate whose supported workflows, remaining limitations and
live-instance evidence are explicit for all four original applications. Incorporate
owner feedback and reviewed translations without replacing the historical UI.

## Starting point

Read [HARDENING.md](../ops/HARDENING.md) for the dated acceptance record and
[TRANSLATION_HANDOFF.md](../ops/TRANSLATION_HANDOFF.md) for language coverage.
Original catalogs, browser-language detection and local language selection are
already implemented. Do not spend this sprint rebuilding those features. Capture
the current commit, working-tree changes and deployed revision before testing;
local results must not be presented as evidence for a different deployed build.

## Work items

### 13.1 — account, instance and preference isolation

- Exercise login, logout, expiry, account changes and instance changes in v1–v4.
  Use the mock's accounts and both supported local hostnames for deterministic
  tests; distinguish hostname routing checks from independent-server acceptance.
- Confirm requests, streaming connections and server-only links use the selected
  instance. Old credentials, cached account data and subscriptions must not leak
  into the next session. Check concurrent tabs and version switching.
- Check layout persistence by version/instance/account. V1 keeps its original
  desktop deck; v2–v4 offer both original modes. The server's advanced-interface
  checkbox does not control this client.
- Check language persistence by version/browser, ordered browser preferences,
  English fallback and reload. Keep interface language separate from posting
  language and private server settings.

### 13.2 — reviewed translations and formatting repairs

- Integrate supplied, reviewed adapter translations outside the original trees,
  beginning with Russian. Follow the existing handoff for identifiers, ICU
  placeholders, malformed historical entries and formatting gaps.
- When translations or linguistic review are unavailable, update the handoff
  with the exact outstanding strings and continue other acceptance work. Do not
  author translations to close the sprint or describe partial catalogs as complete.
- Preserve the version-specific catalogs and English fallback. Verify Russian
  plurals, regional/script matching, RTL presentation, asset-load failure recovery
  and the picker on narrow screens. Review screenshots of any changed labels.

### 13.3 — browser and live-instance acceptance

- Run the existing Chromium suite and Firefox acceptance subset. Add focused
  regression coverage for observed failures, including keyboard navigation and
  mobile layouts where changes affect them.
- Establish WebKit engine coverage where the environment supports it. Record
  actual Safari/device checks separately; a WebKit test is not proof of Safari
  acceptance. Record untested browsers rather than silently treating them as passed.
- Incorporate the owner's mastodon.social results for each version: login, read
  existing timelines, navigation, preferences, server handoffs and logout.
  Test another instance when an authorized account is available. Automated writes
  remain on mastodon_mock; live writes require an explicitly authorized test account
  and specified actions. Never include tokens or private content in evidence.
- Reproduce reported failures against the mock where possible, fix the affected
  adapter, and identify the candidate revision that contains each fix.

### 13.4 — release evidence and rollback

- Update the version feature matrices and operations notes with supported,
  unsupported, untested and server-handoff outcomes.
- Build all four versions, verify preserved sources, generate a compatibility
  report and check Pages subpaths, OAuth return routes, locale/media assets and
  the root picker. Public metadata probes do not establish account acceptance.
- Record the candidate revision, test commands/results, screenshots, known
  limitations and previous successful Pages revision. Document rollback using
  [DEPLOY.md](../ops/DEPLOY.md); do not perform a deployment or rollback merely to
  complete this document. After an authorized deployment, verify the actual
  deployed revision and repeat the public smoke checks.

## Acceptance and deliverables

- Each version has a traceable acceptance entry, with live checks either evidenced
  or explicitly outstanding. No unresolved session-isolation or credential-routing
  failure is accepted as release-ready.
- Owner-reported blockers have a reproduction and fix, or a named unresolved issue
  that prevents the corresponding release claim.
- Original screens/styles and source-preservation checks remain intact. Available
  reviewed translations are integrated; missing translation work stays in the handoff.
- Feature matrices, browser evidence, candidate/rollback details and compatibility
  reports agree about what was actually tested and published.

## Validation

```bash
npm ci
npm run build
npm test
PLAYWRIGHT_BROWSER=firefox npx playwright test restored-applications streaming server-handoffs hardening locales
npm run verify:upstream
npm run report:compatibility -- --instance=https://mastodon.social --out=artifacts/sprint-13-compatibility.json
```

Use [API_COMPATIBILITY.md](../ops/API_COMPATIBILITY.md) for live checks and
[MAINTENANCE_AUTOMATION.md](../ops/MAINTENANCE_AUTOMATION.md) for report comparison.
Run workflow/security checks when those files or dependencies change. Do not add
Dependabot, advance upstream baselines, rebrand, import v5 or extract a shared client.

Next: [Sprint 14](SPRINT_14.md) closes remaining historical workflow gaps.
