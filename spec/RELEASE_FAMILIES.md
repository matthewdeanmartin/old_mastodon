# Release families

A **release family** is a run of Mastodon releases that look and feel the same
on screen. Families are grouped by appearance, not by feature set. Mastodon's
version numbers follow feature and server changes, so a major release can be
hardly a release at all for the web interface, and a minor one can be a
redesign.

## Support rule

Old Mastodon supports one version per family: the latest release in that
family. With [feature backfill](FEATURE_BACKFILL.md), an older version in the
same family would differ only in small visual details, so maintaining it adds
cost without a look anyone would choose it for.

## Families

Recorded 2026-12-06 from the upstream history in `../REFERENCE/mastodon` and the
picker screenshots in `site/previews/`.

| Family | Releases | Look | Latest release | Offered as |
| --- | --- | --- | --- | --- |
| Left Shark | 0.x | Server-rendered dashboard, profile and post pages. No React app. | 0.1 | v0 (reconstructed) |
| Blue Classic | 1.0–3.5 | Dark multi-column deck, compose panel with the mascot, slate column headers, blue buttons. 2.9 adds single column. | 3.5.19 | v3 |
| Purple Classic | 4.0–4.2 | The same deck with the purple brand color, new logo, stacked names and a navigation panel in single column. | 4.2.29 | v4 (4.0.15) |
| Redesign | 4.3–4.7 | 2024 redesign: new icons, sidebar navigation, compose pills, hashtag chips. 4.4 reorders navigation and restyles content warnings; 4.6 redesigns profiles. | 4.7.7 | v4.7 |
| Sidebar | 5.x | The 5.0 navigation sidebar and rebuilt components. | 5.0.0 | v5 |

Owner decision, 2026-12-06: the classic deck splits into **Blue Classic** and
**Purple Classic**. The layout is the same, but people react to a color change
first, and 4.0's switch from blue to purple is the change they notice. Both
names appear on the version picker and the comparison page.

Purple Classic is offered as 4.0.15 rather than the family's latest, 4.2.29.
Moving v4 to 4.2 would be a new port. The [4.0 and 4.2 decision brief](4_0vs4_2_confusion.md) compares the competing family boundaries and baseline choices.

## Left Shark visual references

The March 16, 2016 release opened on an API directory. Its profile and individual
post pages already had avatars, timestamps and counters. The home composer
arrived on March 21. Left Shark uses the August 18 server-rendered dashboard.
[March home template](https://github.com/mastodon/mastodon/blob/v0.1.0/app/views/home/index.html.haml) · [Composer commit](https://github.com/mastodon/mastodon/commit/f14f462eaf) · [August home template](https://github.com/mastodon/mastodon/blob/68c93f8b859617fb6bb2dc5cf6c5f9a6362bf6a8/app/views/home/index.html.haml)

The first Old Mastodon port already included a dashboard capture. Its capture
script signed in to a local mock and seeded the timeline. Use the pinned image
for visual comparisons even if the version picker gets a newer screenshot.
[Original dashboard JPEG](https://github.com/matthewdeanmartin/old_mastodon/blob/84fd9d2c9564a63b4a1ca95ade284bac7d9d95f9/site/previews/v0.jpg)

These additional reference shots were rendered on December 6, 2026 in Firefox at
1280 × 800. The March views use the tagged Haml templates and stylesheet with
fixture data and stand-ins for Rails helpers. Fonts are served locally and the
stylesheet’s background photo resolves to the bundled JPG. The August views
use the first port at `84fd9d2c` with its original timeline fixtures.

| Source | Home | Profile | Post |
| --- | --- | --- | --- |
| Mastodon v0.1.0, March | [API directory](reference/v0/march-home.png) | [Profile](reference/v0/march-profile.png) | [Post](reference/v0/march-thread.png) |
| Old Mastodon’s August reconstruction | [Dashboard](reference/v0/august-home.png) | [Profile](reference/v0/august-profile.png) | [Post](reference/v0/august-thread.png) |

For the transition to the later web UI, Rochko’s retrospective dates the public
announcement to October 6, 2016 and includes a demo of that October interface.
[Mastodon’s two-year retrospective](https://blog.joinmastodon.org/2018/10/mastodons-2-year-anniversary/)

## Stylesheet churn by release

These figures come from the web app stylesheet,
`app/javascript/styles/mastodon/components.scss`, together with CSS modules from
4.6 on, compared between the last patch release of each minor version.
**Rewritten** counts removed or replaced lines. It approximates how much of the
existing look changed. Added lines mostly come from new features. Icon counts
are changed files under the icon and image folders.

| Releases | Added | Rewritten | Icons | Notable |
| --- | ---: | ---: | ---: | --- |
| 0.1 → 1.0 | — | all | — | Server pages replaced by the React deck. |
| 1.6 → 2.0 | — | — | 1 | Stylesheet moved; not comparable by lines. |
| 2.0 → 2.4 | 1,804 | 745 | — | Composer redesign. |
| 2.4 → 2.9 | 1,313 | 758 | — | DM column (2.6), profile column (2.8), single column default (2.9). |
| 2.9 → 3.0 | 766 | 220 | 0 | Quiet. |
| 3.0 → 3.5 | 1,813 | 521 | — | Poll restyle; otherwise quiet. |
| 3.5 → 4.0 | 1,367 | 547 | 50 | New logo, navigation panel, purple brand color. |
| 4.0 → 4.1 | 129 | 42 | 3 | Nothing. |
| 4.1 → 4.2 | 1,608 | 925 | 7 | Hashtag header, onboarding, search. |
| 4.2 → 4.3 | 3,436 | 1,663 | 327 | **The redesign.** |
| 4.3 → 4.4 | 1,295 | 1,200 | 51 | Content warnings and filters restyled, navigation reordered, mobile navigation. |
| 4.4 → 4.5 | 657 | 253 | 9 | Quiet (quote posts arrive). |
| 4.5 → 4.6 | 4,820 | 1,881 | 102 | Profile redesign, design tokens. |
| 4.6 → 4.7 | 484 | 17 | 27 | Nothing. |
| 4.7 → 5.0 | 5,015 | 4,644 | 31 | **The sidebar redesign.** |

Line counts flag *when* a release changed the look. Screenshots decide whether
the change makes a new family. The 4.4 and 4.6 work is large by line count, but
it lands mostly on profiles and secondary screens.

## Compare in multi-column

Single column hides most of the differences. Judge families from the
multi-column (advanced) layout. Multi-column captures at 1440×860 against the
mock, 2026-12-06:

| Step | Multi-column change |
| --- | --- |
| 1.6 → 2.9 → 3.5 → 4.0 | Same skeleton: compose drawer with mascot, Home, Notifications, Getting started. Shades only: composer controls, timestamps, stacked names, bookmark icon, purple Publish button. |
| 4.0 → 4.3 | Same skeleton, new skin: every icon, composer pills, hashtag chips, new palette. New family. |
| 4.3 → 4.7 | Same skin. The Getting started column gives way to the sidebar navigation; column headers get collapse controls. A shade. |
| 4.7 → 5.0 | New skeleton: icon rail, no compose drawer, placeholder column, new post action bar. Upstream's 5.0 commits include "Implement new navigation in advanced (multi-column) layout" (#40522) and "Never show Getting started column in advanced UI" (#40529). New family. |

### Reproduce

```bash
cd ../REFERENCE/mastodon
f=app/javascript/styles/mastodon/components.scss
git diff --numstat v4.2.29 v4.3.23 -- $f 'app/javascript/**/*.module.scss'
git diff --name-only v4.2.29 v4.3.23 -- app/javascript/images app/javascript/svg-icons app/javascript/material-icons | wc -l
git log --oneline --no-merges v4.2.29..v4.3.23 | grep -i redesign
```

## Lineup

Changed 2026-12-06, from eight versions to five:

| Version | Release | Family | Status |
| --- | --- | --- | --- |
| v0 | 0.1 | Left Shark | Kept. |
| v1 | 1.6.1 | Blue Classic | Retired. `/v1/` forwards to v3. |
| v2 | 2.9.4 | Blue Classic | Retired. `/v2/` forwards to v3. |
| v3 | 3.5.19 | Blue Classic | Kept (family latest). |
| v4 | 4.0.15 | Purple Classic | Kept. |
| v4.3 | 4.3.23 | Redesign | Retired. `/v4.3/` forwards to v4.7. Its pinned language catalogs stay in `upstream/v4.3/` as a translation donor for v3 and v4. |
| v4.7 | 4.7.7 | Redesign | Kept (family latest). |
| v5 | 5.0.0 | Sidebar | Kept (family latest). |

`sources.json` records the retired versions under `retired` (the build writes a
forwarding page for each, keeping `?layout=` and the `#/` route) and the v4.3
donor under `translationDonors` (checked by `npm run verify:upstream`). Earlier
sprint records under `spec/` still describe all eight versions as they were
then.
