# Old Mastodon

Use your Mastodon account through five versions of the web interface, from
the reconstructed 2016 client through Mastodon 5.

Old Mastodon is a third-party client, like Elk or Phanpy. It is an independent
project, not part of Mastodon, and you keep the account you already have on your
own server. [Old Mastodon is not Mastodon](BRANDING.md) explains which links go
where and who to ask for help.

**Open it: https://matthewdeanmartin.github.io/old_mastodon/**

[Compare screenshots of all five interfaces](https://matthewdeanmartin.github.io/old_mastodon/versions/) · [Use the old Mastodon interface](https://matthewdeanmartin.github.io/old_mastodon/use-the-old-mastodon-interface/) · [Installation options](https://matthewdeanmartin.github.io/old_mastodon/install/)

## Installation options

- **[Web](https://matthewdeanmartin.github.io/old_mastodon/)** — Easy. Open it in your browser.
- **[Fork on GitHub Pages](docs/SELF_HOSTING.md#github-pages-fork)** — You control when Old Mastodon updates.
- **[Localhost](docs/LOCALHOST.md)** — Harder. You control CSP and Permissions Policy headers.
- **[PWA](https://matthewdeanmartin.github.io/old_mastodon/)** — Open the site and use your browser's install option. In Safari on iPhone or iPad, choose **Share → Add to Home Screen**.
- **[Tauri](spec/TAURI_RUNBOOK.md)** — Easy Windows installer with additional sandboxing controls.
- **[Hosted/SuperApp](docs/HOSTED_MODE.md)** — Difficult. For Mastodon instance administrators only.

To build from source or host a copy on any static web host, see
[self-hosting](docs/SELF_HOSTING.md). See [design principles](DESIGN.md) for the
project's goals, [contributing](CONTRIBUTING.md) for developer setup and
[the CDN inventory](CDNS.md) for where client assets come from.

## What is it?

Old Mastodon serves the clients as static files. Each version has an adapter
that connects it to today's server API. The later clients retain their upstream
screens, composers, dialogs and styles. Version 0.1 reconstructs the original
pages from their templates and styles.

The client runs in your browser or desktop app and talks directly to your
Mastodon server. Old Mastodon has no server of its own.

## Usage

1. Open https://matthewdeanmartin.github.io/old_mastodon/ and choose a version.
2. Type your server's address in the **Your Mastodon server** box (it starts as
   `mastodon.social`) and click **Sign in**.
3. Approve the app on your server's authorization page. You're returned to the
   old interface, signed in.

Each version shows its menus in your browser's language when that version of
Mastodon had a translation for it.

Just want a look? v0, v4, v4.7 and v5 can be browsed without an account: use the
"Just looking?" links on the landing page (mastodon.social), or **Look around
without signing in** on a version's sign-in screen for any server. v3 always
needs an account, as it did originally.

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
  **Use single-column layout** or **Use multi-column layout** on a v3–v5 card.
  Clicking the version name uses your saved layout or that version's original
  default. The picker, sign-in screen and **Client settings** share one layout
  preference in this browser.
- Settings you change in Old Mastodon are saved in this browser, not on your
  server.

v0 never had a light theme, so its light theme is made up and marked
experimental.

To get notifications when no tab is open, tick **Send notifications to this
browser** on a version's sign-in screen (v3–v5, in browsers that support it).
Your browser asks for permission; signing out turns them off again.

In v3 and v4, quote notifications and edits to posts you quoted appear in the
original notification column. Both composers use your server’s character, attachment
and poll limits. In v3, a matching server filter can hide a post or show its filter
title with a **Show more** button.

In v3 and v4, open **Filtered notifications** to accept or dismiss requests.
Both clients show quote posts in the timeline, let you quote an eligible post
from its menu, and let you choose who may quote your own posts. In v3 you can
also edit a post, follow a hashtag, and translate a public post when your server
offers translation. Both classic profiles show featured accounts, featured hashtags and followers you know when the server supplies them. Open a featured hashtag on a profile to read that account’s posts using it.

To leave, log out from the app's menu. That clears the credentials stored in the
browser. To revoke the app's access completely, remove it under
**Preferences → Account → Authorized apps** on your server.

Some features only work in the server's own web interface, such as account
settings, filters in older versions and administration. The old interfaces link
to those pages on your own server.

At the bottom of each version's menu (Getting started, or the navigation panel
in v4) there is one extra line, **Old Mastodon**. Use it to:

- open another version;
- change the layout for v3–v5 in **Client settings**, or restore each version's
  original layout;
- pick a different display language, if your browser's language isn't the one
  you want.

To move your preferences to another browser, open **Client settings → Export settings file**.
In the other browser, open **Client settings → Import settings file** and select the JSON file.
It carries your appearance, layout, languages and website preferences. You sign in separately on each device.
Self-hosters can also test optional [remoteStorage sync](spec/remotestorage.md).

## The versions

Mastodon's version numbers follow its features, not its looks. Some major
releases barely changed the screen; some minor ones redesigned it. Old Mastodon
groups releases into **release families** that look the same, and offers the
last release of each. With features being added to the older versions, two
releases from one family would differ only in small details. See
[release families](spec/RELEASE_FAMILIES.md) for the evidence.

| Version | Release family | Mastodon release | What it looks like |
|---|---|---|---|
| v0 | **Left Shark** (0.x server pages) | 0.1 (Aug 2016), reconstructed | Before the React app: the original server-rendered dashboard, profiles and post pages, rebuilt as a browser app from their own templates and stylesheet. The left menu opens notifications, bookmarks, favorites, private conversations, local and federated timelines, and trending posts. Lists and followed hashtags expand there too. You can reply, quote, bookmark or edit a post from its own page, publish media with descriptions, vote in polls and follow hashtags. It retains its original Edit profile page; authorized apps and password changes open on your server, as the API can't do them. |
| v3 | **Blue Classic** (1.0–3.5) | 3.5.19 (2022) | The classic dark multi-column deck with its blue buttons, as it looked from 2017 to 2022. Single-column mode, Explore, bookmarks, lists, the profile directory and the audio player. |
| v4 | **Purple Classic** (4.0–4.2) | 4.0.15 (2022) | The same deck after Mastodon 4.0: purple buttons, the new logo, a navigation panel in single-column mode, a filters UI and post editing. |
| v4.7 | Redesign (4.3–4.7) | 4.7.7 (2026) | Mastodon's 2024 redesign: new icons, a reworked compose box and navigation. The last 4.x, with quote posts, collections, a Featured tab on profiles and alt-text reminders. |
| v5 | Sidebar (5.x) | 5.0.0 (2026) | Mastodon's current redesign: a new navigation sidebar, custom feeds and a light theme that follows your system. |

Each one is a separate copy of that release's frontend source, not one interface
adapted to different server APIs. v0 is rebuilt from Mastodon 0.1's
server-rendered pages. For a look at the interface that followed those pages,
Eugen Rochko included an October 2016 demo in [Mastodon’s two-year retrospective](https://blog.joinmastodon.org/2018/10/mastodons-2-year-anniversary/).

Earlier copies of Old Mastodon also offered v1 (1.6), v2 (2.9) and v4.3. Their
addresses still work and open v3, v3 and v4.7, the versions from the same
release family.

## Compatibility

Every version targets current Mastodon servers (5.x, which mastodon.social runs
in 2026). Support for v0–v4 is still in progress. Older servers are not
supported.

Old interfaces keep their look but are gaining the features you need to read
today's Mastodon, such as quote posts and polls, built from each version's own
parts. Until a feature arrives in your version, it links to your server instead.
See the [design principles](DESIGN.md) and the
[feature roadmap](spec/FEATURE_BACKFILL.md).

## License

Mastodon source is copyright its original contributors and distributed under the
GNU Affero General Public License v3; see [LICENSE](LICENSE) and the per-version
licenses kept with each source snapshot. Old Mastodon is an independent project,
not affiliated with or endorsed by Mastodon GmbH or Mastodon Inc.
