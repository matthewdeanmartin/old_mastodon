# Current-server API audit (Sprint 14)

Date: 2026-12-01. Reference: a local Mastodon checkout of `main` at
v5.0.0-beta.1 plus 91 commits (10 Nov 2026), `config/routes/api.rb` and
`CHANGELOG.md` from 4.0.0 to 5.0.0 (unreleased). This audit is static: it compares
the API paths and fields each copied frontend uses with that source. Browser and
live checks are in [Sprint 17](../spec/SPRINT_17.md).

Endpoint counts used by each frontend and its adapters: v1 41, v2 61, v3 79,
v4 89. Every path they call still exists in the current routes, except the ones
listed under "Handled" below.

## Handled by adapters (before or during this sprint)

| Difference | Versions | Handling |
|---|---|---|
| `GET /api/v1/search` removed | v1–v4 | Rewritten to `/api/v2/search`; v1 also turns hashtag objects back into strings. |
| `GET /api/v1/statuses/:id/card` removed | v1 | Card read from the status (`actions/cards.js` patch). |
| Media processed in the background (`POST /api/v2/media` returns 202 with no URL) | v1, v2 | `media.mjs` uploads to v2 and polls `GET /api/v1/media/:id` for up to 30 s. v3 and v4 already handle this. |
| IDs are opaque strings | v1–v4 | `normalizeResponse` keeps every `id`/`*_id` as a string. |
| Notification types newer than the baseline | v1–v4 | Shown as a placeholder with a link to the server. |
| Localized fallback text for rarer notification types (5.0+) | v1–v4 | **New:** the adapter sends each version's rendered types as `supported_types[]`. The server then adds sanitized `fallback` text for types such as moderation warnings and severed relationships, and the placeholder shows it. Older servers ignore the parameter. |
| Status edits over streaming (`status.update`) | v1–v4 | Original reducers updated through the streaming patch. |
| Quote posts and unsupported media types | v1–v4 | Notice in the post with a link to the server; quoted content is never rendered. Polls also get the notice in v1. |
| Private Rails endpoints (`/api/web/settings`, `/api/web/embeds`, push subscriptions) | v1–v4 | Local settings and links to the server; see SERVER_HANDOFFS.md. |
| Streaming URL discovery used deprecated `/api/v1/instance` | v1–v4 | **New:** reads `configuration.urls.streaming` from `/api/v2/instance`, then falls back to v1, then the instance origin. |
| Rate limiting | v1–v4 | `Retry-After` respected; drafts kept. |

## Deprecated but still served

These work today. Each sends a `Deprecation` header and could be removed in a
later release; adapt them if that happens.

| Endpoint | Deprecated | Used by | Impact if removed |
|---|---|---|---|
| `GET /api/v1/instance` | 2022-11-14 | v2–v4 frontends (instance info) | About page and limits fall back to defaults. |
| `GET/POST /api/v1/filters` | 2022-11-14 | v2, v3 | Keyword filters stop applying in the client; the server still filters with v2 filters. |
| `GET /api/v1/suggestions` | 2021-05-16 | v2 | Follow suggestions empty. Rewriting to `/api/v2/suggestions` needs the response unwrapped (`[{source, account}]`). |
| `GET /api/v1/accounts/:id/identity_proofs` | 2022-03-30 | v2 | Already returns an empty list. |

## Harmless differences

- `blur` filter action (4.4+): v4.0 treats any action other than `hide` like
  `warn`, so the whole post goes behind its filter warning. That hides more than
  intended but shows nothing it shouldn't.
- New fields (quote approval, `group_key`, `missing_attribution`, rule
  translations and others) are ignored by the old code.
- Grouped notifications (`/api/v2/notifications`) are optional; v1 notifications
  are still served.
- The `follow` OAuth scope is deprecated but still accepted.
- Posts with both media and a poll (5.0): older composers can't create them, and
  they display both parts.

## Not verified statically

Response details that need a running app: media metadata shapes in v1's gallery,
the exact rendering of fallback HTML, and streaming event names against the
current streaming server. These are on the Sprint 17 checklist.
