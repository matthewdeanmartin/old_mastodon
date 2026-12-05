# Branding and support

Old Mastodon is an independent project that adapts historical Mastodon web interfaces into a static client. Someone can open the client on GitHub Pages, on their own computer, or on a community website and sign in to the same home server. The place serving the interface and the place keeping the account can have different operators.

## What to tell users

For a community running its own Mastodon server, a short About entry is enough to explain who runs it. For example, “WahooYahoo is an independently operated community running Mastodon. For account help, contact the WahooYahoo admins.” Give an admin handle and an email address people can use if they are locked out. If WahooYahoo only hosts a copy of the client, describe it as the client host and direct account questions to the user's home server. [Mastodon's server setup guide](https://docs.joinmastodon.org/admin/setup/)

| What someone needs | Where to send them |
| --- | --- |
| Help with a broken interface, such as a recurring client 404 | [Old Mastodon issues](https://github.com/matthewdeanmartin/old_mastodon/issues) |
| Help with an unavailable hosted copy | The operator of the site serving that copy |
| Account recovery, server rules or moderation | The account's home server. Its About page identifies the operator. Use the in-app reporting flow for a post or account. |
| Mastodon software documentation or upstream source | [Mastodon documentation](https://docs.joinmastodon.org/) or [mastodon/mastodon](https://github.com/mastodon/mastodon) |

`mastodon.social` is one specific server. It is the right account-support destination for someone whose account lives there. Mastodon's project site is [joinmastodon.org](https://joinmastodon.org/).

## Historical interfaces

Keep the familiar navigation, footer labels and crash screens. Explain the relationship in the project documentation and the hosted site's About information. When an old resource moves, preserve the label and update its destination. For example, **Apps**, **Mobile apps** and **Get the app** refer to Mastodon's app directory, which includes the official iOS and Android apps and third-party clients. Old Mastodon's own installation options are on the version picker. [Mastodon app directory](https://joinmastodon.org/apps)

The v1 contribution notices explicitly describe the upstream Mastodon software and link to its repository. Record changes to imported frontend files, including link repairs, in the [frontend patch inventory](ops/frontend-patches.json). The [upstream maintenance guide](ops/UPSTREAM_UPDATES.md) explains how to compare the adaptations with their pinned originals.

v4.7 and v5 also preserve an upstream keyboard Easter egg. On the timeline, click an empty part of the page. Tap the arrow keys in order (Up, Up, Down, Down, Left, Right, Left, Right), then press B, A and Enter. Skip the space bar and keep each pause under one second. The final Enter opens Mastodon's donation page in the current tab. [Original key sequence](upstream/v4.7/app/javascript/mastodon/components/hotkeys/index.tsx) · [Original donation handler](upstream/v4.7/app/javascript/mastodon/features/ui/index.jsx)

## Names and marks

Mastodon GmbH publishes separate guidance for server operators and for projects that substantially adapt the software. An independently named server such as `wahooyahoo.social` can describe itself as running Mastodon. Using the mark in a permitted server subdomain, such as `mastodon.wahooyahoo.social`, triggers a specific visible disclaimer under the policy. Operators considering such a name should consult the exact wording and domain conditions. [Mastodon trademark policy](https://joinmastodon.org/trademark)

For derived software, the policy calls for a project's own name, logo and branding and allows truthful descriptions of compatibility or derivation. A standalone port of the web interfaces fits that guidance more closely than an ordinary server installation. The use of “Mastodon” in the **Old Mastodon** product name is therefore a separate naming question from crediting the original interfaces or routing support requests. [Mastodon trademark policy](https://joinmastodon.org/trademark)
