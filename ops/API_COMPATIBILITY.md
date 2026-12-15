# API compatibility maintenance

Use this checklist to test the clients against a live Mastodon server. For
automated checks, see [compatibility reports](MAINTENANCE_AUTOMATION.md).

1. Record the date, instance version from `/api/v2/instance`, app commit and
   browser used. Consult official Mastodon API changelogs and deprecations.
2. Run each version's contract tests and clean locked build separately.
3. On an authorized test account, check OAuth login/logout, timeline pagination,
   threads, notifications, profiles, search and streaming/reconnection. Verify
   media and new status types render safely. Record unavailable capabilities.
4. With permission for test writes, check posting, reply, CW, visibility,
   attachment alt text, favourite/boost and follow/unfollow. Clean up test posts.
5. Repair each version's adapter boundary independently. Add a regression fixture
   for the observed response change; never store access tokens or private posts.
6. Verify server-only links resolve on the signed-in user's instance, and version
   switching does not expose credentials in URLs or break callback routing.
7. Record results and unresolved failures in a dated report. Deploy as a separate
   step, and keep the previous artifact for rollback.

Do not change historical source baselines as an incidental API repair. Baseline
changes require provenance, license review and visual comparison.

## Shared rich text handling, 2026-12-14

[Issue #8](https://github.com/matthewdeanmartin/old_mastodon/issues/8) exposed
a difference between servers that send raw heading tags and Mastodon's web
clients, which expect the server to convert them to bold paragraphs. All five
clients use [the shared response adapter](../apps/adapter-safety/server-data.mjs)
for post HTML, bios and profile field values. This change lives outside the
imported trees, so it has no per-file entry in the frontend patch ledger.

On upgrades, compare the adapter with [Mastodon 4.7.7's strict sanitizer](https://github.com/mastodon/mastodon/blob/v4.7.7/lib/sanitize_ext/sanitize_config.rb)
and the new release's `app/javascript/config/html-tags.json`. Check tags,
attributes, classes, link schemes and heading conversion. The adapter also
separates table cells and rows, preserves the `tag` and `me` link relations
and leaves out MathML conversion. Media attachments and preview embeds have
separate rules. Run `node --test tests/unit/server-html.test.mjs` to check
ordinary posts, repeated sanitization and both modern HTML renderers.

## GoToSocial browser check, 2026-12-06

Tested the local static build under `/old_mastodon/` in Chromium against a separate loopback origin running GoToSocial 0.22.3+git-5a6c8e2 in Docker with SQLite. Two local accounts completed the application's OAuth flow. The checkout was at `02871e56`.

| Check | Observed result |
| --- | --- |
| Mention from a second account | The 4.0 notifications page displayed the mention. The 4.7.7 page displayed an empty list and 404 alerts. Authenticated GET requests returned 200 for `/api/v1/notifications` and 404 for `/api/v2/notifications`. The current site redirects 4.3 to 4.7. |
| Custom emoji list | The 4.7 loader called `/api/v1/custom_emojis` without a bearer token and raised an uncaught 401 error. Requesting the same list with the session token returned 200. GTS allows anonymous access when the administrator enables `instance-expose-custom-emojis`. |
| Other missing routes | Browser requests to `/api/v2/notifications/policy`, `/api/v1/instance/languages` and `/api/v1/instance/translation_languages` returned 404. The 4.7 streaming fallback polls grouped notifications at intervals of 20–40 seconds after its initial poll. The frequency on the reporter's server remains unknown. |
| Timeline, media and favourite | The authenticated home timeline, status creation, PNG upload and favourite requests returned 200. Chromium decoded the uploaded image preview. These checks covered local content. The intermittent failures on the reporter's instance remain unexplained. |

### Results after the client fixes

Chromium displayed the same GTS mention in v0, v3, v4, v4.7 and v5. Both modern clients received 200 for their authenticated custom emoji requests. In v4.7, with an empty emoji database and a simulated 404 for custom emojis, the picker still inserted 👍 into the composer.

With the streaming fallback active, advancing the browser clock through four 41-second intervals produced four successful v1 notification polls and zero further requests to the missing v2 list or policy. Reloading the client probes server capabilities again.

The two initial 404 popups came from the notification policy and translation language GET requests. The modern clients now treat a 404 on either request as an unavailable feature. Other HTTP errors still follow the existing alert handling.

### Hashtag and custom emoji follow-up, 2026-12-06

Tested the local 4.7.7 build in Chromium against Docker GoToSocial `0.22.1+git-fdff42b`. The reporter identified their package as `3.5.3+0.22.1_7`.

| Check | Observed result |
| --- | --- |
| Open a known hashtag | Both the tag details and timeline returned 200. The details contained `history: []`, and the timeline contained the seeded post. After the fix the page showed the tag, follow button and post, and omitted the unavailable statistics. |
| Insert a custom emoji | The authenticated emoji list included categorized and uncategorized uploads and had no ETag. The fixed 4.7 picker showed the uncategorized emoji and inserted `:probebare:` into the composer on first load and after reload. |

### Compatibility survey with the v5 client

Chromium ran the local static build at checkout `a6c7460f`. Public-server tests used guest mode and read-only requests. Signed-in tests used the existing local GTS container.

| Server and scenario | Observation |
| --- | --- |
| Mastodon 4.7.7 on mastodon.au | The local public timeline and photography hashtag timeline each returned 20 posts. Explore displayed 10 trending tags, and the directory displayed profiles. Authenticated actions were outside this guest test. |
| Akkoma 3.20.1 on pleroma.envs.net | The public timeline returned 20 posts and the directory displayed profiles. Both screens also showed a 404 popup. The instance supports v1 instance metadata. The client requested v2 and received 404. Trending tags returned 404 and the UI displayed an empty list. |
| GTS 0.22.3, followed hashtags | Following a local tag succeeded. Its timeline displayed a public test post. Opening Followed Hashtags then showed the page-render error. The v5 list reads the first history entry even when GTS sends an empty array. |
| GTS, collections and notification requests | The account collections endpoint returned 404 and the column displayed an error. The notification requests endpoint also returned 404, but its column displayed both “All clear!” and an error popup. |
| GTS, rate limiting during version switching | Rapid page reloads reached the local server's rate limit. Switching to v4.7 then received 429 on credential verification and showed the sign-in screen. The shared sign-in restoration code clears the saved sign-in on any verification failure, including transient errors. |

A separate Playwright check delayed an uncategorized custom emoji response with no ETag until after the picker opened. The v4.7 picker inserted the emoji immediately. In v3 and v4 the emoji only appeared after closing and reopening the picker. In v5 it was absent on first open, and the v5 database reader still requires an ETag before returning the stored custom emoji list. The v0 composer has no equivalent picker. The v0, v3 and v4 hashtag timelines all displayed the public GTS test post.

### Maintaining the v5 compatibility changes

The per-file record for v5 is in [frontend-patches.json](frontend-patches.json). After importing a new frontend, check the following behaviors in addition to running the source preservation test.

- When v2 instance discovery returns 404, both startup and the Mastodon store read v1 metadata. Posting languages can come from that metadata. A missing tag-trends route falls back to the original v1 trends route. Keep the fallback limited to 404 so permission and service failures remain visible.
- GoToSocial can return an empty hashtag history and an emoji list without an ETag. Verify Followed Hashtags, then open the picker before the emoji response arrives and insert a custom emoji. Keep the storage and picker patches together.
- Check both collection tabs and Filtered Notifications against an instance lacking the list APIs. The columns should explain the capability is unavailable and omit their create or settings controls. Successful empty lists keep their normal UI.
- In all five clients, a transient failure verifying a saved credential blocks entry and offers Retry and preserves the credential for a fresh verification. A rejected credential still fails sign-in. The browser regression cases are in [server-restoration.spec.cjs](../tests/e2e/server-restoration.spec.cjs).
