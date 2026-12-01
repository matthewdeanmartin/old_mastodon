# Sprint 13 — adapter translations and session isolation

Status: 13.1 and 13.2 done locally (2026-12-01), uncommitted. 13.3 ongoing. This specification does not authorize a commit,
push or deployment.

Owner decisions, 2026-12-01:

- A separate translation agent ("Sol") translates the adapter labels. It waits
  until 13.1 is done.
- Browser coverage is Firefox only.
- Browser integration tests and live-instance acceptance move to the final sprint,
  [Sprint 17](SPRINT_17.md). This sprint uses the build and Node unit tests.
- The owner has used the apps in Firefox against mastodon.social without obvious
  failures. That is not yet recorded as per-version acceptance evidence.

## Outcome

The labels the port adds (sign-in, footer, language and layout controls, server
handoffs, error messages) can be translated without touching the upstream
catalogs. Sessions stay isolated by version, instance and account.

## 13.1 — adapter catalog (additive overlay)

- Move the port's English labels into one shared catalog,
  `apps/adapter-i18n/messages/en.json`. All keys start with `old_mastodon.`, so
  they can never replace an upstream key. These are the port's own strings, not
  historical ones, so one catalog serves every version. A version simply ignores
  keys it doesn't use.
- Translations go in `apps/adapter-i18n/messages/<code>.json`, using the
  upstream catalog codes (for example `ru`, `pt-BR`, `zh-TW`). A version without
  that upstream catalog does not offer the language, so the file is unused there.
- Repairs to malformed historical strings go in
  `apps/vN/locale-overrides/<code>.json`, one file per version and locale. Each
  entry gives the replacement `message` and a non-empty `reason`, and its key
  must already exist in that version's upstream `en.json`.
- Runtime merge order: upstream `en.json`, then the upstream locale catalog with
  invalid entries removed, then overrides, then adapter English, then the
  adapter translation. Adapter text falls back to English key by key.
- The build fails when:
  - an adapter key lacks the prefix or exists in any upstream `en.json`;
  - a translation has a key that English lacks, is empty, does not parse with the
    pinned formatter, or uses different ICU arguments from English;
  - a translation file's code is not an upstream catalog code in any version;
  - an override's key is not upstream, it has no reason, or its arguments differ
    from the upstream English message.
- `npm run verify:upstream` and `ops/frontend-patches.json` are unchanged by
  translation work. No file under `apps/vN/frontend/` or `upstream/` changes.
- Translations are machine-generated. Label them that way in the handoff, and
  don't describe a language as reviewed or complete.

## 13.2 — session and preference isolation (code review)

Review the session, settings and cache keys in each version's `session.js`,
`settings.js`, `api.js` and `main.jsx`:

- Credentials are tab-scoped and keyed by version. Requests, streams and server
  links use the session's origin. Logout and failed restore remove the session.
- Cached account data and local layout settings are scoped by instance and
  account, so switching either does not show the previous account's data.
- The interface language stays per version and browser, separate from the
  posting language.

Fix real defects found. Add a Node unit test where the logic can be tested
without a browser. Browser checks are listed for Sprint 17.

Result (2026-12-01): no defects found. Credentials are in sessionStorage under
`old-mastodon:vN:session`, so they are per tab and per version. Every API, stream
and server-link adapter reads the origin from that session, and `api.js` refuses
to send the token to any other origin. Local settings use
`old-mastodon:vN:settings:<origin>:<account>`. The v2–v4 IndexedDB and asset
caches and the original settings stores use `old-mastodon:vN:cache-scope`, which
is the origin plus account and is reset before each app load. v1's original code
uses no browser storage. Logout and failed restores remove the session.

## 13.3 — documentation

Keep the README's version and compatibility tables, the feature matrices and
`ops/TRANSLATION_HANDOFF.md` consistent with what is implemented.

## Validation

```bash
npm run build
node --test tests/unit/*.test.mjs
npm run verify:upstream   # needs the local Mastodon reference checkout
```

Next: [Sprint 14](SPRINT_14.md), current-server compatibility.
