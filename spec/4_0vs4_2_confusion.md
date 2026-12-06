# Which release belongs on the Purple Classic card?

**Recommendation.** Keep 4.0 through 4.2 together. Use 4.2.29 as the target for a future Purple Classic port. Today the v4 card launches 4.0.15. The picker can show both the family range and the exact release it launches until a replacement passes acceptance.

## What someone using the deck would recognize

The project already made a deliberate split at 4.0. Blue Classic and Purple Classic share a deck layout, but the brand color, logo and stacked names are visible throughout an ordinary session. The comparison used the advanced layout so the composer, home timeline, notifications and navigation could be judged together. Server features can be backfilled independently of that choice. [Release-family comparison](RELEASE_FAMILIES.md) · [Design principles](../DESIGN.md)

4.2 has a credible claim to being a transition release. Someone who spent much of their time searching would remember its new search popout, recent searches and redesigned results. Hashtag discovery and onboarding changed too. The project's stylesheet comparison counted 925 rewritten lines and seven changed image or icon files between 4.1 and 4.2. [Mastodon’s 4.2 announcement](https://blog.joinmastodon.org/2023/09/mastodon-4.2/) · [Comparison method](RELEASE_FAMILIES.md#stylesheet-churn-by-release)

4.3 moved the boundary onto the screens people continually use. It changed the post composer, iconography and palette across the web app, as well as content warnings and link previews. The same comparison counted 1,663 rewritten lines and 327 changed image or icon files between 4.2 and 4.3. The project's captures place 4.3 and 4.7 on the same side of that change. The counts help locate the change. The repeated experience of composing and reading is the stronger reason to draw the line there. [Mastodon’s 4.3 announcement](https://blog.joinmastodon.org/2024/10/mastodon-4.3/) · [Deck comparisons](RELEASE_FAMILIES.md#compare-in-multi-column)

One control makes this easy to check against the tagged source. In both 4.0.15 and 4.2.29, the composer’s visibility menu uses the globe for public posts and the open padlock for unlisted posts. In 4.3.23 those entries render Material icons, including the new quiet-time symbol. Someone who opens that menu every day encounters the same visual vocabulary in 4.0 and 4.2. [4.0.15 visibility menu](https://github.com/mastodon/mastodon/blob/v4.0.15/app/javascript/mastodon/features/compose/components/privacy_dropdown.js#L238-L241) · [4.2.29 visibility menu](https://github.com/mastodon/mastodon/blob/v4.2.29/app/javascript/mastodon/features/compose/components/privacy_dropdown.jsx#L225-L228) · [4.3.23 visibility menu](https://github.com/mastodon/mastodon/blob/v4.3.23/app/javascript/mastodon/features/compose/components/privacy_dropdown.jsx#L95-L98)

## Choices for the landing page

| Choice | What it preserves | Cost or consequence |
| --- | --- | --- |
| Move the existing v4 card to 4.2.29 | The latest stable release tagged in the local reference for the purple deck, consistent with the one-version-per-look rule | Requires a new port and review of adapter patches, historical assets, navigation, localization and server-feature backfills. |
| Keep 4.0.15 as a documented exception | The already ported and tested purple deck, including its original search experience | The family ends at 4.2 while its card continues to launch an older release. A precise release label matters. |
| Start the Redesign family at 4.2 | Gives the discovery and onboarding changes enough weight to define a family | A user choosing v4.7 to recover the 4.2 experience would get a different composer, palette and icon set. This interpretation fits a search-centric recollection better than the daily deck. |
| Give 4.2 its own card | Preserves both search experiences exactly | Adds a third maintained interface around the 4.3 boundary. It needs visible evidence that users would choose it independently even after feature parity. |

## Before switching the baseline

The existing deck comparison jumps from 4.0 to 4.3. For a port decision, capture 4.0.15, 4.2.29 and 4.3 with the same account, posts, theme and viewport. Compare the composer and timelines first, then search and profiles in both layouts. Keep the existing v4 URL and saved settings if the 4.2 port passes local and canary acceptance. The baseline decision is separate from adding profile widgets to the clients people can use today.
