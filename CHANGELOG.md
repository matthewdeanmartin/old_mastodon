# Changelog
All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Fixed
- Posts from other servers now keep heading text as bold paragraphs. Text inside unsupported formatting and tables also stays readable. [#8](https://github.com/matthewdeanmartin/old_mastodon/issues/8)

## [1.0.1] - 2026-12-06
### Fixed
- Fixed notification and custom emoji loading on GoToSocial and stopped repeated requests and 404 popups for unsupported notification and translation features.

## [1.0.0] - 2026-12-06
### Added
- Left Shark (v0.1) now opens notifications, favourites, bookmarks and private conversations from the left menu. You can mark conversations as read.
- The same menu opens the local and federated timelines and trending posts. Expand Lists or Followed hashtags to open a feed. The menu shows up to 20 followed hashtags.
- In Left Shark you can reply to posts, edit your own posts, upload media with descriptions, create and vote in polls, and follow hashtags. The composer uses your server’s limits for posts, attachments and polls.
- Press `?` in Left Shark to see the keyboard shortcuts available on the current page.
- Left Shark, Blue Classic (v3) and Purple Classic (v4) can display and publish quote posts, show quote notifications, and let you remove your own post from someone else’s quote. In the classic composers, the quotation-mark button beside post visibility opens **Who can quote**. In Left Shark, the setting is under **More**.
- Blue Classic and Purple Classic show featured profiles, featured hashtags and followers you know on profile pages. You can also remove a follower, translate a post when the server offers translation, and review filtered notification requests.
- Blue Classic now lets you edit posts and follow hashtags. Both classic composers remind you when an attachment has no description and let you add one before posting.
- Blue Classic and Purple Classic now display notifications about moderation warnings, severed relationships and annual reports.
- You can try upcoming releases in the [canary preview](https://matthewdeanmartin.github.io/old_mastodon/canary/).

### Changed
- The version picker and comparison page now group the interfaces by appearance and name the three oldest designs Left Shark, Blue Classic and Purple Classic. [Release families](spec/RELEASE_FAMILIES.md)
- Left Shark’s light theme uses a pale Glacier version of the original marble background.

### Fixed
- Blue Classic and Purple Classic announce posting and editing results to screen readers and respect reduced-motion preferences when playing animated GIFs.
- Left Shark respects your server’s content filters and keeps post text and media behind content warnings until you open them.
- Quoted posts in Blue Classic and Purple Classic are easier to read in dark mode, including author names, links and timestamps.
- Opening a post in another tab keeps the selected client and thread. Guest tabs also keep the selected Mastodon server. In the desktop app, the post opens in a new app window.
- Signing out signs that account out of other Old Mastodon tabs on the same site. Tabs using another account stay signed in.

### Removed
- The standalone v1 (Mastodon 1.6), v2 (2.9) and v4.3 clients have been retired. Existing links, bookmarks and installed apps for v1 and v2 open v3. Those for v4.3 open v4.7. Your layout choice and links to individual posts carry over.

## [0.4.0] - 2026-12-05
### Added
- Maintainers can run `npm run check:backports` to find stable-branch changes since the last [upstream review](ops/UPSTREAM_UPDATES.md#stable-branch-reviews).
- Client settings can export and import a portable JSON preferences file. Self-hosters can opt into experimental remoteStorage sync, including Dropbox through remoteStorage.js. [Settings sync guide](spec/remotestorage.md)
- You can build a Windows desktop app or NSIS installer from source. The app includes all eight clients, opens sign-in in your system browser and returns you to the desktop window. [Desktop build guide](spec/TAURI_RUNBOOK.md)
- Self-hosters can run `make localhost-archive` after installing the build dependencies to create `artifacts/old-mastodon-localhost.tar.gz`. The archive includes the built site and a local server you can start with Node.js. [Localhost guide](docs/LOCALHOST.md)
- The web app can be installed from a supported browser for a home-screen or desktop launcher and a standalone window.
- The version picker opens v2 through v5 directly in single-column or multi-column layout and remembers the choice in Client settings.
- Client settings brings appearance, layout, sign-in and notifications together for all versions. You can open your server's own settings or return directly to the version picker.
- The landing page says who runs the site.
- Client settings has Mastodon's website-only settings (reduce motion, confirm before boosting, deleting or unfollowing, alt text reminder, quick boosting, swiping, blurred previews, slow mode, image cropping, trends, hover cards, counts in timelines, emoji style), which no API exposes. Each changes only the versions that originally had it.

### Changed
- More of the landing page, sign-in and settings screens are translated. v4.7 has expanded translations, and v1–v4.3 reuse matching translations for text that previously fell back to English.
- Standard web builds include `old-mastodon.json` with hosted mode turned off. Self-hosters can enable sign-in for their own server in that file. [Hosted mode guide](docs/HOSTED_MODE.md)
- The landing page links to the README’s installation options under “Advanced Installation Scenarios”.
- Links to pages on your server show each version's original labels again, without the added "opens on your server" text.
- The landing page introduction is shorter.
- Each version's footer is now just Client settings and Other versions; the language and layout choices moved to Client settings, which also offers language.
- The landing page is more compact, and the language list's first choice reads "Browser's language".
- v2–v4 reduce motion only when your device asks for it, as 4.3 and later already did, instead of always.

### Fixed
- Historical clients recover when a deployment replaces a JavaScript file an open tab still needs. v4.3 and v4.7 reload the current route once, offer a Reload button when a draft is open, and wait for a connection when offline.
- Self-hosted copies now load client assets from the installation directory at the domain root or under a subdirectory. This fixes missing emoji and error images, and lets guests open the remote interaction dialog in v4.3, v4.7 and v5.
- v1's FAQ, User Guide and mobile app links in Getting Started and onboarding now open current resources. Its Mastodon contribution links use the upstream repository's current name.

### Security
- The browser now enforces a Content Security Policy on the picker, sign-in callback, settings and all eight clients. Scripts load from the site's own origin. The localhost server and desktop app also disable access to motion sensors. [Security details](SECURITY.md#content-security-policy)

## [0.3.0] - 2026-12-03
### Added
- Your Mastodon preferences now carry over: showing sensitive media, opening content warnings, GIF autoplay, and your default post visibility, sensitivity, language and quote setting.
- Hosted mode: a Mastodon server's admin can host Old Mastodon for their users, with sign-in that skips the server address and the Authorize screen. Setup guide in docs/HOSTED_MODE.md.
- Push notifications: tick "Send notifications to this browser" on the sign-in screen (v1–v5) to get notifications even with no tab open. Signing out turns them off.
- v1–v4 show a link to "filtered notifications" on your server when Mastodon 4.3+ holds some back for review.
- Appearance (Auto, Dark or Light) on every version's sign-in screen, remembered for every version. v2–v4.3 use their own light themes; v0 and v1 never had one, so theirs is made up and clearly marked experimental.
- Layout (Single column or Advanced, multi-column) on the sign-in screen of v2–v5, remembered for every version.
- One sign-in for the whole site: every version shares it, and with "Stay signed in on this browser" (on by default) it lasts until you sign out, in every tab.
- The README explains which of your settings carry over from your server and which can't.

### Changed
- Signing out in any version signs you out of all of them and revokes the sign-in on your server.
- Signing in again no longer shows your server's Authorize screen each time: Old Mastodon reuses the app it registered with your server.

### Fixed
- Typing something that isn't a server address on the sign-in screen showed a raw browser error instead of "use https".
- v1's sign-in screen couldn't scroll, so on short windows its bottom links were out of reach.

### Security
- A hostile server could run script in v4.3 through a profile bio or field, and script links survived in some places in v1 and v4.7. Every version now cleans everything a server sends before showing it.

## [0.2.0] - 2026-12-02
### Added
- v0: Mastodon 0.1 from August 2016, rebuilt from its original pages: home timeline with posting, profiles, threads, followers and following, and its Edit profile page. It can be browsed without an account, has a link back to your home timeline, and opens hashtags and mentions inside the app.
- v4.7 (Mastodon 4.7.7), the last 4.x: quote posts, collections and the Featured tab on profiles.
- The landing page shows all eight versions in two rows, with a screenshot preview that pops up beside the card you point at, and Mastodon's waving elephant.

### Changed
- v5 moved from Mastodon 5.0.0-beta.1 to the final 5.0.0.

### Fixed
- YouTube and other embedded videos in link previews didn't play.
- The "multi-column layout" switch had no effect in v4.3 and v5.
- Missing loading and error pictures in v4.3 and v5.
- Boost counts showed "NaN" on posts from servers that don't report quote counts.

### Security
- Backported fixes from later Mastodon releases: a reply loop that could freeze the thread view in v2, emoji that could carry markup in v1 and v2, link-preview embed code reduced to a plain video frame in v1–v4, and a custom emoji that failed to load being requested endlessly in v4.7.
- Libraries with known vulnerabilities updated within their versions: v4.3's dependencies, and v4.7's axios.

## [0.1.0] - 2026-12-01
### Added
- A landing page to pick a version, with a screenshot of each, and a language picker that follows your browser.
- v1 (Mastodon 1.6.1), v2 (2.9.4), v3 (3.5.19) and v4 (4.0.15): each the original interface of that release, working with today's Mastodon servers. Sign in with your own server; read timelines, post with content warnings and media, boost, favourite, follow, and use lists, search and notifications as each version did.
- v4.3 (Mastodon 4.3.23), the big 2024 redesign, and v5 (Mastodon 5.0.0-beta.1).
- Live updates through Mastodon's streaming, falling back to regular refreshes when streaming isn't available.
- Look around without signing in, in versions that had a signed-out mode (v4 and later), with "Just looking?" links to mastodon.social.
- The "Old Mastodon" line at the bottom of each version's menu: other versions, single or multi-column layout, and interface language.
- Links to pages only your server can show (settings, admin) are labelled "opens on your server".

### Fixed
- Posts didn't load in v5 when a server left out fields newer Mastodon versions always send.
- In v4.3 and v5 the sign-out confirmation closed by itself before you could confirm.
