# Old Mastodon

Use your Mastodon account through the web interface as it looked in earlier
Mastodon releases, from the 2017 TweetDeck-style deck to the 2022 4.0 interface.

**Open it: https://matthewdeanmartin.github.io/old_mastodon/**

## What is it?

Old Mastodon hosts four historical Mastodon web frontends as static pages, adapted
to work with current Mastodon servers. They are the real upstream frontend code,
with their original screens, composers, dialogs and styles, not imitations. Each
version has a small adapter layer that connects it to today's server API.

It runs entirely in your browser. There is no Old Mastodon server: your browser
talks directly to your own Mastodon instance. Your login is stored only in that
browser tab.

## Usage

1. Open https://matthewdeanmartin.github.io/old_mastodon/ and choose a version.
2. Type your server's domain in the **Instance** box (it starts as
   `mastodon.social`), choose an interface language if you like, and click
   **Sign in**.
3. Approve the app on your server's authorization page. You're returned to the
   old interface, signed in.

Sign-in lasts for that browser tab, so a new tab or a different version asks you
to sign in again.

To leave, log out from the app's menu. That clears the credentials stored in the
browser. To revoke the app's access completely, remove it under
**Preferences → Account → Authorized apps** on your server.

Some features only work in the server's own web interface, such as account
settings, filters in older versions and administration. The old interfaces link
to those pages on your own server.

V2–v4 have both the single-column and advanced (multi-column) layouts. Switch
between them from the Getting started panel or the navigation footer. The
"advanced web interface" setting on your server does not affect this client.

## Installation

You don't need to install anything; just use the link above. It works in any
modern desktop or mobile browser.

To host your own copy, build it from source, or deploy it to your own GitHub
Pages, see [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md). Contributor and
maintainer notes are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## The versions

The four baselines are Mastodon releases v1.6.1, v2.9.4, v3.5.19 and v4.0.15.
Each one is a separate copy of that release's frontend source, not one interface
adapted to different server APIs.

They look similar because Mastodon's web interface kept the same dark multi-column
design from 2016 until its 2024 redesign. Most changes between these releases
added columns, modals and features inside that design. The code changed much more
than the look: upstream frontend source grows from about 24,000 lines in v1 to
about 60,000 in v4.

| Version | Mastodon release | What's different |
|---|---|---|
| v1 | 1.6.1 (2017) | The original. Multi-column desktop deck only, with no single-column mode. |
| v2 | 2.9.4 (2019) | Adds the single-column layout and the advanced-interface choice, plus lists, direct messages, search, the emoji picker, keyboard shortcuts, onboarding and domain blocks. |
| v3 | 3.5.19 (2022) | Adds Explore, the profile directory, bookmarks, the audio player, picture-in-picture video and follow suggestions, plus general polish. |
| v4 | 4.0.15 (2022) | A navigation panel in single-column mode, the new logo, about and privacy-policy pages, a filters UI, choosing which languages to see, and the "interact from your own server" dialog. Visually close to v3, and adds post editing. |

The major visual redesign arrived in Mastodon 4.3 (2024), after the v4.0 baseline.
Interfaces based on the latest 4.3.x and 5.x releases are planned.

## Compatibility

Each interface is the old frontend made to work with the Mastodon server that
people actually use today. mastodon.social runs 5.x in 2026. Old interfaces don't
gain newer features; anything they can't show links to your server instead.

| Interface | Current server (5.x) | Older servers |
|---|---|---|
| v1–v4 | The goal; in progress. | Not a goal. |
| 4.3 and 5.x (planned) | The goal. | Maybe someday: the 5.x interface for people whose server still runs 4.x. |

## License

Mastodon source is copyright its original contributors and distributed under the
GNU Affero General Public License v3; see [LICENSE](LICENSE) and the per-version
licenses kept with each source snapshot. This is an independent project, not
affiliated with Mastodon gGmbH.
