# Design principles

Old Mastodon lets you use your Mastodon account through the web interface you
remember. This page explains what we keep the same, what we change, and why.

## Why this exists

Every time an app redesigns itself, some people stop using it. They didn't
choose to leave. The buttons moved, the columns went away, and the app stopped
feeling like theirs. Old Mastodon gives those people a way to stay. Pick the
version you're used to, sign in with the account you already have, and carry on.

## Old look, current Mastodon

Each version should look and feel like the release it comes from. It shouldn't
work like a museum piece, though. You're reading today's Mastodon, with today's
posts, and an interface from 2019 should still show you all of it correctly.

So we keep two promises:

- **The look stays.** Layout, columns, colors, icons, fonts, spacing, menus and
  the way things move stay as they were in that release.
- **The content is complete.** If someone quotes a post, runs a poll or edits
  what they wrote, you see it properly in every version. You don't get a note
  telling you to go somewhere else.

When the two promises pull against each other, the look wins, and we find
another way to deliver the feature.

## How new features fit into old versions

Some features didn't exist yet when an older version shipped. Quote posts
arrived in 2025, but v3 is from 2022. We add a feature like that to an older
version only if we can build it from that version's own parts.

A quote post in v3 is drawn with v3's own post card, v3's icons and v3's
colors. A setting for who can quote you appears in v3's composer, in the same
kind of dropdown v3 already uses for post privacy. Someone who used v3 in 2022
should feel that the feature had always been there.

We don't paste a newer design into an older version, and we don't add an
explanatory banner where a feature should be.

There is no switch to turn these additions off. They're part of how each
version works now.

### What we add

- **Things you need to read today's Mastodon.** Quote posts, polls, edited
  posts, audio, image descriptions and newer kinds of notification.
- **Things that keep you safe.** Your server's content filters, content warnings,
  sensitive media, and requests from people you don't follow.
- **Things your server already supports.** Its real character limit, bookmarks,
  lists, followed hashtags, private notes and timed mutes, where the old version
  had no way to reach them.
- **Bug fixes.** Old bugs, security fixes and accessibility fixes, when the fix
  doesn't change how the version looks.
- **Translations.** Each version's menus get the languages it was missing, and
  the gaps in its translations are filled.
- **Light and dark.** Every version has both modes. v0 never had a light
  theme, so its light theme is our own and is marked experimental.

### What we leave alone

Some changes are redesigns, not features. We leave them out of older versions:

- the 2024 icons, navigation and compose box;
- grouped notifications ("Alex and 3 others liked your post");
- new columns or pages that would change how a version is laid out, unless that
  version could already add columns of that kind.

To get any of these, open the version that introduced them.

## One version per look

Mastodon's version numbers follow its features, not its looks. Some major
releases hardly changed the screen, and some minor ones redesigned it. So
Old Mastodon groups releases into **release families**, runs of releases that
look and feel the same, and offers the last release of each family:

| Family | Releases | Version offered |
| --- | --- | --- |
| Left Shark (server pages) | 0.x | v0 |
| Blue Classic | 1.0–3.5 | v3 |
| Purple Classic | 4.0–4.2 | v4 |
| Redesign | 4.3–4.7 | v4.7 |
| Sidebar | 5.x | v5 |

Once older versions get today's features, two releases from the same family
would differ only in small details. Each extra version still costs the same to
maintain, so we keep one per family.

Color counts as a different look. Blue Classic and Purple Classic share a
layout, but when Mastodon 4.0 turned its blue buttons purple, many people
noticed that before anything else. Both stay.

The [release families](spec/RELEASE_FAMILIES.md) page has the screenshots and
stylesheet history behind this grouping.

## Works with your server

Old Mastodon has no server of its own. It runs in your browser or desktop app
and talks directly to your Mastodon server. Your server handles your account,
your posts, sign-in and everything else.

Every version should work with the servers people actually use today. If your
server doesn't support a feature yet, its button doesn't appear. It never shows
up broken. Some things only work on your server's own website, such as account
settings and administration. For those, the old interfaces link to the right
page on your server.

## The front door

The version picker, Client settings, sign-in screens, guides and the
**Old Mastodon** line in each version's menu are Old Mastodon's own pages. We
call them the shell. Unlike the versions, they are not copies of anything, so
we hold them to a modern standard:

- **Your language.** Every page and sign-in screen is available in the same
  languages as the picker, including right-to-left languages.
- **Accessible.** Everything works with a keyboard and a screen reader, at
  large text sizes and with reduced motion. We aim for WCAG 2.2 AA.
- **Easy to find.** People who search for "the old Mastodon interface" should
  land on a page that explains what this is and lets them start right away. See
  the [search plan](spec/SEO_PLAN.md).
- **Close to current Mastodon.** The shell takes its colors, type, buttons and
  form fields from Mastodon 4.7, so it looks familiar next to any version.

Over time, the shell's building blocks will become a small design system with
its own Storybook. Contributors can then see every button, card and form field
in one place, in both themes and in every direction of text.

## Ways to run it

You can use Old Mastodon on its website, as an installed web app (PWA), on a
copy you host yourself, on your own computer, as a Windows desktop app, or
through a copy your server's admins set up. Every one of them serves the same
versions, and each choice works independently of the others.

The desktop app has a stricter security model. Its window enforces browser
rules, and the app separately controls what the window may do on your computer.
Any new desktop feature is reviewed against both.

## Where the detail lives

- [Feature backfill roadmap](spec/FEATURE_BACKFILL.md): which features go to
  which versions, and in what order.
- [Old Mastodon is not Mastodon](BRANDING.md): who runs what and where to get
  help.
- [Server-only features](ops/SERVER_HANDOFFS.md): what still links to your
  server, and why.
