# Automated quality gates for hosted use

Old Mastodon may run as part of someone else's service (see
docs/HOSTED_MODE.md). These gates cover what this project adds on top of
Mastodon: its adapters, sign-in, compatibility patches, build and hosting. They
don't re-test Mastodon's own components, reducers or server, or things that are
unlikely to break.

Status: Tier 1 implemented 2026-12-03 (see "Where" for each). Tiers 2 and 3
are proposals.

What Tier 1 found and fixed:

- **A hostile server could run script in v4.3** through a bio or profile
  field: v4.3–v5 trusted the server to sanitize. Fixed with one sanitizer for
  all server data in every version (`apps/adapter-safety/server-data.mjs`). The
  signed-in user's own account (fetched by `session.js`) had bypassed it too.
- `javascript:` addresses survived in v1 links and v4.7 emoji images; now only
  `http(s)` addresses are kept.
- Replacing bad addresses with `null` crashed v5's interface, so they become the
  inert `about:invalid` instead.
- Typing an address that isn't a URL (for example `javascript:alert(1)`) showed
  the browser's raw "Failed to construct 'URL'" error; now the usual "use
  https" message, in all versions.

## Tier 1: before anyone hosts it

### 1. Hostile-server content, every version

The old interfaces render HTML and text from other servers, with sanitizers
that are years old, and modern servers send fields those versions never knew.

- Malicious payloads (`<script>`, `onerror=`, `javascript:` links, SVG, iframe
  and attribute-breakout tricks) are injected into every place server data is
  shown: post content, content warnings, display names, bios, profile fields,
  custom emoji, link cards, poll options, media descriptions and quoted posts.
- Pass: nothing executes (a trap variable stays unset), and the page has no
  event-handler attributes, `javascript:` URLs or non-https iframes.
- Where: `tests/e2e/hostile-content.spec.cjs`.

### 2. The sign-in code stays the same in every version

`session.js` exists once per version. A security fix applied to some copies
and not others is the failure mode the project's rules warn about.

- The security-relevant functions (server address check, requests, sign-in,
  OAuth callback, hosted-mode handling) must be identical in all eight copies
  once the version name is normalized. Sign-out must clear the tab session, the
  pending sign-in and the hosted shared sign-in.
- Where: `tests/unit/session-parity.test.mjs`.

### 3. Tokens go nowhere but the signed-in server

- Over a session in each version: every request carrying the token goes to the
  signed-in server; the token never appears in any URL (requests or page),
  referrer or cookie; it is in localStorage only when hosted `shared_sign_in`
  is on.
- Where: `tests/e2e/token-containment.spec.cjs`.

### 4. OAuth and hosted-config edge cases in every version

- Each version rejects a forged `state`, a callback nobody started, an expired
  pending sign-in, a declined authorization and a token missing permissions,
  and each one leaves a usable sign-in screen.
- Hosted config: malformed JSON, `http:` servers (other than local testing),
  paths, credentials or queries in the server address, `javascript:` and other
  schemes, wrong field types; a shared sign-in for a different server is
  ignored.
- Where: `tests/e2e/oauth-edge-cases.spec.cjs` and
  `tests/unit/hosted-config.test.mjs`.

## Tier 2: what breaks for someone hosting it

### 5. No third-party requests

During a full session in each version, every request goes to the site itself
or the Mastodon server: no fonts, scripts or images from CDNs. (This would have
caught v0's Google Fonts link.)

### 6. Hosted on another domain

Serve `dist/` from a second origin (as `old.example.social` would), with hosted
mode on, and run the smoke set. Catches assumptions about the GitHub Pages
address.

### 7. Weekly check against mastodon.social

Scheduled, read-only and signed out, never blocking pushes: guest browsing in
each version, plus a snapshot of the API fields our compatibility patches
depend on (`tagged_collections`, `quotes_count`, `quote_approval`, link-card
`authors`...). A failure is a failed workflow run only; nothing is posted or
filed in the owner's name.

## Tier 3: release hygiene

### 8. Automated audit of what ships

Script the SECURITY.md procedure: list the packages in the v4.3, v4.7 and v5
browser bundles, run `yarn npm audit`, fail on any shipped package with an
advisory. Run weekly and before releases.

## Not planned

Screenshot comparisons of the upstream interfaces, re-running Mastodon's unit
tests, and further translation checks: they test what isn't ours or hasn't
broken.
