# Feature backfill roadmap

Roadmap opened 2026-12-06; revised the same day for the five-version lineup.
Owner decisions are recorded below. This supersedes the "no newer features in
old versions" rule in [SPRINT_14.md](SPRINT_14.md) and
[HARDENING.md](HARDENING.md). The governing principles are in
[DESIGN.md](../DESIGN.md). The version lineup comes from
[RELEASE_FAMILIES.md](RELEASE_FAMILIES.md).

## Goal

Old versions keep their look but stop being a museum of missing features and old
bugs. Anything needed to read and take part in today's Mastodon gets built into
each version from that version's own parts. In parallel, the shell (picker,
Client settings, guides, 404, per-version sign-in screens and the
**Old Mastodon** menu line) is brought up to modern i18n, accessibility and SEO
standards, with design cues from 4.7. Its components later move into a Storybook
design system.

## Owner decisions (2026-12-06)

| Question | Decision |
| --- | --- |
| Lineup | One version per release family: v0 (Left Shark), v3 (Blue Classic), v4 (Purple Classic), v4.7 (Redesign), v5 (Sidebar). v1, v2 and v4.3 are retired and forward to v3 and v4.7. |
| Priority | Finish the non-v0 server-feature backfills and test them on canary before starting v0. Client-only redesigns stay with the version that shipped them. |
| Visual rule | **Native idiom.** Build each backport from the target version's own components, class names, icons, colors and spacing. It should look like that release could have shipped it. |
| Opt-out | **None.** Backports are always on. There is no "classic only" switch. |
| Backfill targets | v0, v3, v4. v4.7 gets v5 features when the effort is low (the end-of-year report is easy; collections is borderline). v5 gets fixes only. |
| Quote posts | Read **and** write, including quote approval settings. |
| Shell scope | `site/` pages **plus** the per-version sign-in screens and the **Old Mastodon** menu line. |
| Storybook | Shell components first. Per-version kits come later. |

## Definition of done for every backport

1. **Native idiom.** Use only the version's existing components and CSS classes.
   Put any new CSS in that version's adapter stylesheet (`apps/<v>/style.scss`
   or `_old-mastodon.scss`), using its own variables. Original upstream styles
   stay byte-identical, as `tests/unit/preservation.test.mjs` requires. Add no new
   fonts, icon sets or colors.
2. **Recorded patch.** Every upstream file touched has a reason in
   `ops/frontend-patches.json`, so the preservation inventory stays exact.
3. **Feature-detected.** Read the server's capability (`api_versions` in
   `/api/v2/instance`, entity fields, or endpoint 404). If the server lacks the
   feature, hide the control and keep today's server link. Never show a broken
   button.
4. **Translated.** New strings go in the adapter catalog
   (`apps/adapter-i18n/messages`). Where a later upstream catalog (4.7/v5) has
   the same wording, reuse its translations instead of starting from English.
   See [TRANSLATIONS.md](../ops/TRANSLATIONS.md).
5. **Accessible.** Keyboard reachable, with screen-reader names and announced
   state changes. Works in RTL, light and dark.
6. **Tested.** Coverage against `mastodon_mock`, with Playwright in Firefox
   (see [SPRINT_17.md](SPRINT_17.md)). Review a before/after screenshot pair next
   to an existing screen of the same version. Where the mock lacks the endpoint,
   extend the mock first.
7. **Retired handoff.** Remove the matching notice from `compatibility.js` and
   the row in [SERVER_HANDOFFS.md](../ops/SERVER_HANDOFFS.md), and update the
   README version table if users can see the change.

## Feature matrix

**B** = backfill planned · **✓** = the version already has it · **—** = out
of scope for that version · **?** = check the source before scheduling.

Found on 2026-12-06 by searching each version's frontend. Rows marked ? still
need confirmation.

| Feature | v0 | v3 (Blue) | v4 (Purple) | Sprint |
| --- | --- | --- | --- | --- |
| Apply server content filters (filters v2 `filtered` results: warn/hide) | ✓ | ✓ | ✓ | BF-1 |
| Content warning hides the post body and media | ✓ | ✓ | ✓ | BF-1 |
| Server character and attachment counts, URL reservation, poll options and duration | ✓ | ✓ | ✓ | BF-1 |
| "Edited" marker on posts | ✓ | ✓ | ✓ | BF-1 |
| Quote posts: display, all approval states | ✓ | ✓ | ✓ | BF-2 |
| Quote and quoted-update notifications | ✓ | ✓ | ✓ | BF-2 |
| Quote posts: write, approval policy, revoke | ✓ | ✓ | ✓ | BF-3 |
| Polls: display, vote and create | ✓ | ✓ | ✓ | BF-4 |
| Image descriptions (alt text): write | ✓ | ✓ | ✓ | BF-4 |
| Image descriptions (alt text): read | ✓ | ✓ | ✓ | BF-4 |
| Edit own posts | ✓ | ✓ | ✓ | BF-5 |
| Notifications, bookmarks and favourites as individual streams | ✓ | ✓ | ✓ | Left Shark dashboard |
| Reply to a post | ✓ | ✓ | ✓ | Left Shark post page |
| Read list, local, federated and trending post streams | ✓ | ✓ | ✓ | Left Shark dashboard |
| Read private conversations and mark them as read | ✓ | ✓ | ✓ | Left Shark dashboard |
| List followed hashtags in the dashboard sidebar | ✓ | — | — | Left Shark dashboard |
| Follow and unfollow hashtags | ✓ | ✓ | ✓ | BF-6 |
| Remove a follower | — | ✓ | ✓ | BF-6 |
| Filtered notifications (requests from people you don't follow) | — | ✓ | ✓ | BF-7 |
| Newer notification types drawn natively (severed relationships, moderation warnings, annual report) | — | ✓ | ✓ | BF-7 |
| Translate a post | — | ✓ | ✓ | BF-8 |
| Featured profiles, featured hashtags and familiar followers | — | ✓ | ✓ | Classic profile backfills |
| Historical emoji data in picker | — | ✓ | ✓ | Preserve each release’s artwork and data |
| Accessibility fixes that don't change the look | B | B | B | BF-9 |

Classic implementation and verification are recorded in [reading quotes](CLASSIC_SPRINT_1.md), [posting and account actions](CLASSIC_SPRINT_2.md) and [notifications](CLASSIC_SPRINT_3.md). BF-9 still needs manual screen-reader and visual review.

Retiring v1 and v2 removed most of the matrix. Bookmarks, lists, private notes,
timed mutes, audio, edit history, post language and announcements all ship in
3.5 already.

### Needs a decision before scheduling

| Feature | Versions | Question |
| --- | --- | --- |
| Purple Classic on 4.2.29 | v4 | The rule picks the family's latest (4.2.29); v4 is 4.0.15. See [the comparison and port options](4_0vs4_2_confusion.md). |

### Out of scope

These are redesigns, so open a newer version to get them: grouped notifications,
the 2024 icons and navigation, the 4.3+ compose box, the "ALT" badge styling,
custom homepages and the v5 sidebar.

## Roadmap

Two tracks run side by side: **Backfill (BF)** in the historical clients and
**Shell (SH)** for Old Mastodon's own pages. Each sprint is marked:

- **Grunt work**: copy a pattern that already exists in a later version or in our
  own code. The risk is volume, not design.
- **Brain surgery**: changes to an old version's Redux store, normalizers,
  streaming or routing, where a mistake breaks reading the timeline. Needs the
  mock extended first and careful review.
- **Mixed**: some of each, called out inside the sprint.

| Order | Sprint | Kind | Targets |
| --- | --- | --- | --- |
| 1 | BF-1 Groundwork, safety, correctness | Mixed | v0, v3, v4 |
| 1 | SH-1 4.7 design tokens | Grunt | shell |
| 2 | BF-2 Quote posts, read | Brain surgery | v0, v3, v4 |
| 2 | SH-2 Accessibility | Grunt | shell |
| 3 | BF-3 Quote posts, write | Brain surgery | v0, v3, v4 |
| 3 | SH-3 Internationalization | Grunt | shell |
| 4 | BF-4 Polls and image descriptions in v0 | Grunt | v0 |
| 4 | BF-5 Editing | Grunt | v0, v3 |
| 4 | BF-6 Hashtags and followers | Grunt | v0, v3, v4 |
| 5 | BF-7 Notifications | Mixed | v3, v4 |
| 5 | BF-8 Translate and emoji | Mixed | v3, v4 |
| 5 | SH-4 Search | Grunt | shell |
| 6 | BF-9 Accessibility fixes in the clients | Grunt | all |
| 6 | BF-10 v4.7 gets v5 features; bug sweeps | Mixed | v4.7, all |
| 6 | SH-5 Storybook design system | Mixed | shell |
| Any | Sprint 17 Integration tests and release acceptance | Grunt | all |
| Any | Cleanup after retirement | Grunt | repo |

## Backfill sprints

### BF-1: Groundwork, safety and correctness (Mixed)

Safety work comes first. An old client that shows a post the user's own filters
should hide is a real harm.

- *Grunt:* a per-version `capabilities` helper that reads `/api/v2/instance`
  once per session. Add a backport section to the patch registry, a native-idiom
  review checklist in the PR template, and adapter catalog keys for new strings.
- *Brain surgery:* apply filters v2 `filtered` results in v3. 3.5 still runs its
  own client-side v1 keyword filters inside its timeline selectors. The server's
  per-post `filtered` result has to feed the same selector without breaking the
  v1 filters (deprecated but still served). "Warn" uses v3's collapsed presentation
  with the filter title, and "hide" removes the post. v4.0 shows how upstream did
  it one release later.
- *Grunt:* v0 filters, content warnings and sensitive media. v0 is our own
  React code, so this is plain component work in v0's styles.
- *Grunt:* read the character limit, media limits and poll limits from the
  server in v0, v3 and v4, replacing the hardcoded 500. 4.3+ shows the pattern.
- *Grunt:* "edited" marker in v0.

Done: a filtered post never appears unfiltered in any version, tested against
the mock with both warn and hide filters.

### BF-2: Quote posts, read (Brain surgery)

The hardest sprint. A quote is a second status inside a status, and the 2022
stores were never built to hold one.

- Import the quoted status into the store when a post arrives over REST or
  streaming (v3's and v4's `importFetchedStatus` normalizers), keep it in sync on
  `status.update` and delete, and survive the immutable-v3 records' shape.
- Draw it with that version's own status card, nested at most one level deep.
  Show nested quotes as a link.
- Handle every [Quote](https://docs.joinmastodon.org/entities/Quote/) state:
  accepted, pending, rejected, revoked, deleted, unauthorized, and quoted
  content from blocked or muted accounts. Show the quoted body only when the
  state allows it, and give every other state a short native placeholder. Apply
  the reader's filters to the quoted post as well.
- Run the quoted content through the same DOMPurify sanitizer.
- Quote and quoted-update notifications drawn with each version's notification
  row.
- v0 is grunt work by comparison: our own React, one more nested `.entry`.
- Remove `old_mastodon.notice.quote` from `compatibility.js` for these versions.

### BF-3: Quote posts, write (Brain surgery)

- Compose reducer and submit action: `quoted_status_id` and
  `quote_approval_policy`, kept through drafts, rate-limit retries and the
  existing failed-post recovery.
- A **Quote** action in the "..." menu, and a composer preview in the version's
  reply-preview style.
- A quote approval selector (public / followers / just me) styled like the
  version's privacy dropdown. Default it to the server-side preference, which
  Old Mastodon already reads.
- Let authors remove their post from someone else's quote.
- Hide all of it when the server doesn't support quotes.

### BF-4: Polls and image descriptions in v0 (Grunt)

v3 and v4 already have both. v0 needs poll display, voting, results and
creation, plus writing image descriptions, all in 2016 markup. The code is
routine; the judgement is how a 2016 page would have shown a poll.

### BF-5: Editing (Grunt)

- v3: edit your own posts by porting v4.0's edit flow. 3.5 and 4.0 share most of
  their composer, and 3.5 already shows edit history.
- v0: edit through the dashboard composer.

### BF-6: Hashtags and followers (Grunt)

- Follow and unfollow hashtags: port v4.0's hashtag header button into v3; add it
  to v0's hashtag feed.
- Remove a follower in v3 and v4 (one API call, one menu item).

### BF-7: Notifications (Mixed)

- *Brain surgery:* filtered notifications (notification requests) in v3 and v4.
  This is a new screen with accept and dismiss, built from each version's account
  list and column parts. It replaces today's server link.
- *Grunt:* draw newer notification types with each version's own row, using the
  server's `fallback` text only when there's no native row. Notifications stay
  ungrouped.

### BF-8: Translate and emoji (Mixed)

- *Grunt:* translate button in v3, ported from v4.0.
- Keep each classic emoji picker and its historical data.

### BF-9: Accessibility fixes in the clients (Grunt)

Fixes only, with no visual change: accessible names on icon-only buttons, focus
management in modals and menus, live-region announcements for posting and
errors, reduced motion for GIFs and transitions, and keyboard access for every
new control from BF-1 to BF-8. 4.7's alt-text reminder becomes a native
confirmation dialog in v3 and v4. Each fix carries a before/after screenshot
showing no visual change. The work is grunt; the screen-reader checks take time.

### BF-10: v4.7 gets v5 features, plus bug sweeps (Mixed)

- *Grunt:* compare v4.7.7 and v5.0.0 for server-facing features rather than
  redesigns. The two use the same API endpoints, so differences are mostly UI.
  Port the cheap ones, such as the end-of-year report, into 4.7's idiom.
- *Brain surgery, if chosen:* collections. Write it up before porting.
- *Grunt:* list known upstream bugs fixed after each baseline that don't change
  the look, such as crashes, RTL layout, focus and race conditions, and apply
  them as recorded patches.

## Shell sprints

The shell is Old Mastodon's own code, so it follows modern standards rather than
the native-idiom rule.

### SH-1: 4.7 design tokens (Grunt)

- Pull color, type scale, spacing, radius, focus ring and button/form-field
  tokens from 4.7's `styles/mastodon/tokens/` into one shared stylesheet. The
  4.7 Storybook stories for `button`, `form_fields`, `callout`, `alert` and
  `badge` are the reference.
- Apply them to the picker, Client settings, guides, 404, update recovery, the
  per-version sign-in screens and the **Old Mastodon** menu line. Inside a
  historical client only the sign-in screen takes 4.7 cues; the menu line keeps
  the host version's look. Keep the Blue Classic and Purple Classic badges.
- Light and dark from the same tokens.

### SH-2: Accessibility (Grunt)

- WCAG 2.2 AA across all shell pages, in both themes, LTR and RTL. Extend
  `tests/accessibility/shell.spec.cjs` (axe) to every shell page and every
  version's sign-in screen.
- Check keyboard order, focus visibility, 200% zoom and 320px reflow, reduced
  motion and target sizes. Do a manual screen-reader pass with NVDA and
  VoiceOver and record the results in [HARDENING.md](HARDENING.md).

### SH-3: Internationalization (Grunt)

- No hardcoded user-visible text in the shell. Picker, settings, guides, 404,
  sign-in screens, menu line and the retired-version forwarding pages all read
  from catalogs.
- All 52 picker locales cover the sign-in screens. Use ICU plurals. RTL with
  JavaScript disabled on static pages. Have a fluent reader check the new
  Blue Classic and Purple Classic names, which were machine-translated.
- Translate the walkthrough and install guides as demand warrants.

### SH-4: Search (Grunt)

Most of [SEO_PLAN.md](SEO_PLAN.md) stages 1–2 has shipped. What's left: social
cards that show a version screenshot, family names in the comparison page's
metadata, and stage 3 measurement, which needs the verified Search Console
property (owner task).

### SH-5: Storybook design system (Mixed)

- *Brain surgery, small:* the shell is plain HTML, CSS and JavaScript, not React.
  Choose Storybook's HTML renderer or another workshop tool, and keep the stories
  from drifting from the real pages by building both from the same partials.
- *Grunt:* stories for tokens, buttons, form fields, version cards (with family
  badges), settings rows, the language picker, notices and the sign-in form, in
  light/dark and LTR/RTL, with the a11y addon in CI.
- Later, outside this roadmap: per-version kits (status card, composer, column)
  for v3 and v4, so backports can be reviewed visually next to the originals.
  v4.7 and v5 already ship upstream stories (about 90 in v4.7).

## Other upcoming work

- **Sprint 17, integration tests and release acceptance (Grunt).** Run the
  browser suite in Firefox, and do the owner's live checks on mastodon.social for
  the five versions. See [SPRINT_17.md](SPRINT_17.md).
- **Cleanup after retirement (Grunt).** `package.json` still lists dependencies
  only v1 and v2 used (EmojiOne, the emoji-mart 2 and react-select 2 aliases,
  Redux 3 and others). Removing them changes the lockfile, so it needs its own
  `npm install` and a full test run. Archive the v1/v2 port notes in `spec/`.

## Validation

```bash
npm ci
npm run build
npm test
PLAYWRIGHT_BROWSER=firefox npm test
npx playwright test -c playwright.accessibility.config.cjs
npm run verify:upstream
npm run report:compatibility -- --instance=https://mastodon.social
```

Live checks on mastodon.social follow the rules in [SPRINT_17.md](SPRINT_17.md).
Writes need an explicitly authorized test account. Quote and poll writes count
as writes.

## Risks

- **Mock coverage.** `mastodon_mock` may not model quote approval states,
  filters v2 results or notification requests. BF-1 to BF-3 depend on extending
  it first.
- **Patch drift.** Every backport touches upstream files. Keep patches small and
  local, so `scripts/upgrade-workspace.mjs` can still re-apply them when a
  baseline moves.
- **Older servers.** Feature detection hides missing features but doesn't add
  support for older servers. The README still says only current servers are
  supported.
- **Translation load.** New strings in 52 locales. Reusing translations from the
  4.7/v5 catalogs keeps this manageable.
