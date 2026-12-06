# Old Mastodon is not Mastodon

Old Mastodon is a third-party web client for Mastodon. It belongs in the same
category as [Elk](https://elk.zone/), [Phanpy](https://phanpy.social/) or
[Mawkingbird](https://mawkingbird.com/). It takes the web interfaces from five past Mastodon releases, one for each look Mastodon has had, and
runs each one as a standalone app that signs in to your existing Mastodon
account.

Old Mastodon is an independent project. It is not affiliated with or endorsed by
Mastodon GmbH or Mastodon Inc.

You don't need a new account or a different server. Your account, posts,
followers, server rules and moderation all stay with your home server. Old
Mastodon only changes how they look on your screen.

## Why it looks like Mastodon

Each version is Mastodon's own interface code from that release. It keeps
Mastodon's logo, mascot, menus and links. Those links still go to the Mastodon
project, not to Old Mastodon:

| Link in the old interface | Where it goes |
| --- | --- |
| **Apps**, **Mobile apps**, **Get the app** | Mastodon's [app directory](https://joinmastodon.org/apps), which lists the official apps and other third-party clients. Old Mastodon's own install options are on the [install page](https://matthewdeanmartin.github.io/old_mastodon/install/). |
| **Documentation**, FAQ, user guide, help links | [Mastodon's documentation](https://docs.joinmastodon.org/) |
| **Source code**, "Mastodon is open source software", contribution notices | The Mastodon project's repository, [mastodon/mastodon](https://github.com/mastodon/mastodon). Old Mastodon's source is at [matthewdeanmartin/old_mastodon](https://github.com/matthewdeanmartin/old_mastodon). |
| Sign-up and server-finder links, the Mastodon link in the v5 footer | [joinmastodon.org](https://joinmastodon.org/) |
| Donation and sponsor links (v4.7 and v5, including a hidden keyboard shortcut kept from the original) | Mastodon's [sponsors page](https://joinmastodon.org/sponsors). Money given there supports the Mastodon project. It does not go to Old Mastodon. |

Old Mastodon adds only a few things of its own: the version picker, the
**Old Mastodon** line at the bottom of each version's menu, **Client
settings** and the sign-in screens.

## Where to get help

| What you need | Who to ask |
| --- | --- |
| An Old Mastodon screen is broken or shows an error | [Old Mastodon issues](https://github.com/matthewdeanmartin/old_mastodon/issues) |
| A copy of Old Mastodon on someone else's website is down | Whoever runs that website |
| Account recovery, server rules, moderation or a blocked account | Your home server's admins. Its About page says who they are. To report a post or account, use the report option in the app. |
| Mastodon itself, or a problem that also happens on your server's own website | [Mastodon's documentation](https://docs.joinmastodon.org/) or [mastodon/mastodon](https://github.com/mastodon/mastodon) |

`mastodon.social` is one Mastodon server among many. It is the right place for
account help only if your account is there.

## For server admins hosting a copy

Most people use the public copy and never need this section. If you run a
Mastodon server and host Old Mastodon for your users
([hosted mode](docs/HOSTED_MODE.md)), tell them that it is an independent
client and that account questions still go to you. For example:

> example.social offers Old Mastodon, an independent third-party client, at
> old.example.social. For account help, contact the example.social admins at
> admin@example.social.

## Name and trademark

Mastodon's name and logo belong to the Mastodon project. Old Mastodon uses the
name to say which software it was made from and works with. See Mastodon's
[trademark policy](https://joinmastodon.org/trademark).
