# Design principles

Old Mastodon preserves historical Mastodon interfaces as single-page clients. The version picker, settings and sign-in callback are static pages. The client has no application server. The user's Mastodon instance provides authentication, data, streaming and federation.

## Preserve the interface

Keep each release's appearance and interaction patterns. Put new site navigation and installation controls on the landing page or in footers. Changes inside a historical interface serve the compatibility, accessibility of preferences, translation, theme and security goals below.

- Backport client-side security fixes.
- Backport translation strings and fill gaps in each version's catalogs.
- Provide client-side preferences for server-side settings the REST API cannot reach, where the client can implement their effects. Support additional settings and preferences as they become available.
- Support light and dark modes in every version.
- Mastodon 0.1 started as a small shell. Its reconstruction needs more new code than the later clients.

## Maintain compatibility

Historical clients should work with current Mastodon servers. Treat historical upstream releases as mostly static and expect to maintain their compatibility patches here. Treat the current client as a moving target. Aim for compatibility with both current and earlier Mastodon servers.

## Keep installation choices independent

Support GitHub Pages, localhost, an administrator-configured superapp, an installed PWA and a Tauri desktop application. Each uses the same versioned interfaces. A browser installation can also be a PWA, and an administrator can configure hosted sign-in independently of the launcher.

Tauri has a different security model. Its WebView enforces browser policies while Tauri controls native capabilities. Review both when adding a desktop feature.
