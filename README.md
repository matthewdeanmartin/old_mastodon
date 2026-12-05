# Old Mastodon

Use your Mastodon account through eight versions of the web interface, from
the reconstructed 2016 client through Mastodon 5.

**Open it: https://matthewdeanmartin.github.io/old_mastodon/**

[Compare screenshots of all eight interfaces](https://matthewdeanmartin.github.io/old_mastodon/versions/) · [Use the old Mastodon interface](https://matthewdeanmartin.github.io/old_mastodon/use-the-old-mastodon-interface/) · [Installation options](https://matthewdeanmartin.github.io/old_mastodon/install/)

## Installation options

- **[Web](https://matthewdeanmartin.github.io/old_mastodon/)** — Easy. Open it in your browser.
- **[Fork on GitHub Pages](docs/SELF_HOSTING.md#github-pages-fork)** — You control when Old Mastodon updates.
- **[Localhost](docs/LOCALHOST.md)** — Harder. You control CSP and Permissions Policy headers.
- **[PWA](https://matthewdeanmartin.github.io/old_mastodon/)** — Open the site and use your browser's install option. In Safari on iPhone or iPad, choose **Share → Add to Home Screen**.
- **[Tauri](spec/TAURI_RUNBOOK.md)** — Easy Windows installer with additional sandboxing controls.
- **[Hosted/SuperApp](docs/HOSTED_MODE.md)** — Difficult. For Mastodon instance administrators only.

See [design principles](DESIGN.md) for the project's goals and constraints, and [contributing](CONTRIBUTING.md) for developer setup.

See [branding and support](BRANDING.md) for operator and project responsibilities and [the CDN inventory](CDNS.md) for where client assets come from.

## What is it?

Old Mastodon serves the clients as static files. Each version has an adapter
that connects it to today's server API. The later clients retain their upstream
screens, composers, dialogs and styles. Version 0.1 reconstructs the original
pages from their templates and styles.

The client runs in your browser or desktop WebView and talks directly to your
Mastodon instance. Your sign-in lasts for the tab or persists on the device
according to your **Stay signed in** preference.

## Usage

1. Open https://matthewdeanmartin.github.io/old_mastodon/ and choose a version.
2. Type your server's address in the **Your Mastodon server** box (it starts as
   `mastodon.social`) and click **Sign in**.
3. Approve the app on your server's authorization page. You're returned to the
   old interface, signed in.

Each version shows its menus in your browser's language when that version of
Mastodon had a translation for it. The text this site adds is being retranslated;
see the [translation handoff](ops/TRANSLATION_HANDOFF.md).

Just want a look? v0, v4, v4.3, v4.7 and v5 can be browsed without an account: use the
"Just looking?" links on the landing page (mastodon.social), or **Look around
without signing in** on a version's sign-in screen for any server. v1–v3 always
need an account, as they did originally.

You sign in once: every version uses the same sign-in. With **Stay signed in on
this browser** (ticked by default) it lasts until you sign out, in every tab; untick
it on a shared computer and it ends when the tab closes. Signing out in any
version signs you out of all of them.

### Why it may not look like your usual Mastodon

Old Mastodon is a separate app that signs in to your server, the way a phone
app does. Mastodon shares only some of your settings with apps like that; the
rest stay with Mastodon's own website.

- **Carried over:** showing sensitive media, opening content warnings, GIF
  autoplay, and your default post visibility, language and quote setting.
- **Not carried over:** light or dark theme, single column or advanced
  (multi-column) layout, and which columns you had. On the version picker, choose
  **Use single-column layout** or **Use multi-column layout** on a v2–v5 card.
  Clicking the version name uses your saved layout or that version's original
  default. The picker, sign-in screen and **Client settings** share one layout
  preference in this browser.
- Nothing you change here changes your settings on your server.

v0 and v1 never had a light theme, so theirs is made up and marked
experimental.

To get notifications when no tab is open, tick **Send notifications to this
browser** on a version's sign-in screen (v1–v5, in browsers that support it).
Your browser asks for permission; signing out turns them off again. If your
server holds back notifications from people you don't follow (Mastodon 4.3+),
v1–v4 show a link to review them on your server; v4.3 and later show them
themselves.

To leave, log out from the app's menu. That clears the credentials stored in the
browser. To revoke the app's access completely, remove it under
**Preferences → Account → Authorized apps** on your server.

Some features only work in the server's own web interface, such as account
settings, filters in older versions and administration. The old interfaces link
to those pages on your own server.

At the bottom of each version's menu (Getting started, or the navigation panel
in v4) there is one extra line, **Old Mastodon**. Use it to:

- open another version;
- change the layout for v2–v5 in **Client settings**, or restore each version's
  original layout;
- pick a different display language, if your browser's language isn't the one
  you want.

To move your preferences to another browser, open **Client settings → Export settings file**.
In the other browser, open **Client settings → Import settings file** and select the JSON file.
It carries your appearance, layout, languages and website preferences. You sign in separately on each device.
Self-hosters can also test optional [remoteStorage sync](spec/remotestorage.md).

## Installation

You don't need to install anything; just use the link above. It works in any
modern desktop or mobile browser.

To host your own copy, build it from source, or deploy it to your own GitHub
Pages, see [docs/SELF_HOSTING.md](docs/SELF_HOSTING.md). Mastodon server admins
can host it for their users with one-step sign-in: see
[docs/HOSTED_MODE.md](docs/HOSTED_MODE.md). Contributor and
maintainer notes are in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## The versions

The baselines are Mastodon releases v1.6.1, v2.9.4, v3.5.19, v4.0.15, v4.3.23,
v4.7.7 and v5.0.0.
Each one is a separate copy of that release's frontend source, not one interface
adapted to different server APIs.

They look similar because Mastodon's web interface kept the same dark multi-column
design from 2016 until its 2024 redesign. Most changes between these releases
added columns, modals and features inside that design. The code changed much more
than the look: upstream frontend source grows from about 24,000 lines in v1 to
about 60,000 in v4.

| Version | Mastodon release | What's different |
|---|---|---|
| v0 | 0.1 (Aug 2016), reconstructed | Before the React app: the original server-rendered dashboard, profiles and post pages, rebuilt as a browser app from their own templates and stylesheet. It has a home timeline, posting, boosts and favourites, hashtag feeds (an addition), and its original Edit profile page; authorized apps and password changes open on your server, as the API can't do them. |
| v1 | 1.6.1 (2017) | The original. Multi-column desktop deck only, with no single-column mode. |
| v2 | 2.9.4 (2019) | Adds the single-column layout and the advanced-interface choice, plus lists, direct messages, search, the emoji picker, keyboard shortcuts, onboarding and domain blocks. |
| v3 | 3.5.19 (2022) | Adds Explore, the profile directory, bookmarks, the audio player, picture-in-picture video and follow suggestions, plus general polish. |
| v4 | 4.0.15 (2022) | A navigation panel in single-column mode, the new logo, about and privacy-policy pages, a filters UI, choosing which languages to see, and the "interact from your own server" dialog. Visually close to v3, and adds post editing. |
| v4.3 | 4.3.23 (2024) | Mastodon's big redesign: new icons, a reworked compose box and navigation, and a cleaner, more modern look. Starts in single-column mode, as 4.3 did. |
| v4.7 | 4.7.7 (2026) | The last 4.x, in the 4.3 design: adds quote posts, collections (shareable lists of accounts), a Featured tab on profiles, "followers you know" and alt-text reminders. |
| v5 | 5.0.0 (2026) | Mastodon's current redesign: a new navigation sidebar, custom feeds, quote posts and a light theme that follows your system. |

The major visual redesign arrived in Mastodon 4.3 (2024), after the v4.0 baseline.

## Compatibility

Each interface is the old frontend made to work with the Mastodon server that
people actually use today. mastodon.social runs 5.x in 2026. Old interfaces don't
gain newer features; anything they can't show links to your server instead.

| Interface | Current server (5.x) | Older servers |
|---|---|---|
| v0–v4 | The goal; in progress. | Not a goal. |
| v5 | The goal. | Maybe someday: the 5.0 interface for people whose server still runs 4.x. |
| v4.3 | The goal. | Not a goal. |
| v4.7 | The goal. | Not a goal. |

## License

Mastodon source is copyright its original contributors and distributed under the
GNU Affero General Public License v3; see [LICENSE](LICENSE) and the per-version
licenses kept with each source snapshot. This is an independent project, not
affiliated with Mastodon gGmbH.
