# Translations runbook

How Old Mastodon's interface languages work, and how to add or fix a
translation.

There are three kinds of text:

| Text | Where it lives | Who edits it |
| --- | --- | --- |
| Mastodon's own interface strings | Each version's original catalogs under `apps/vN/.../mastodon/locales/` | Nobody. They stay as Mastodon shipped them. Fixes go in overrides and overlays (below). |
| Old Mastodon's own labels in the clients (sign-in screen, loading text, footer, server links, notices, errors) | `apps/adapter-i18n/messages/<code>.json` | This project |
| The landing page and comparison page | `site/messages/<code>.json` | This project |

## How a language is chosen

A client uses the first of these that it has a catalog for:

1. The language picked on that version's sign-in screen.
2. The site-wide language picked on the landing page or in **Client settings**.
   Choosing it in Client settings clears the per-version choices.
3. The browser's languages, in order.
4. English.

Regional preferences resolve to the closest available catalog. Chinese scripts
and regions, and the historical Norwegian and Portuguese codes, have explicit
matching. Switching language reloads the client, because some original modules
read the locale when they load. Only the selected language pack is downloaded;
English is bundled.

The interface language is separate from the account's posting language. Don't
use the account's `source.language` to change the interface, and don't change
the language of new posts when the interface language changes.

On the landing page, a language-specific URL (such as `/pt-br/`) keeps its
language. Choosing a language from the dropdown also sets the site-wide
preference. Opening a language link does not.

## What the build does for you

Each version loads its own original messages and formatting data. The build
also fills gaps from other Mastodon releases:

- **Backporting.** For a locale missing in v3 or v4, or a string missing from a
  catalog, the build uses a translation from the closest later pinned release.
  The retired v4.3's catalogs still serve as one of those releases; they are
  kept in `upstream/v4.3` for this alone.
  It does this only when the message ID, the English wording and the ICU
  arguments all match. `dist/vN/locales/manifest.json` lists these under
  `backported`.
- **v4.7 overlays.** Translations saved for v4.7 also fill gaps in v3 and v4 on
  the same matching rules. Existing valid translations and historical repairs
  take precedence.
- **Validation.** Every message is checked with the exact React Intl formatter
  that version ships. Invalid or empty entries are dropped from the built pack,
  so that version's English shows instead. `dist/vN/locales/validation.json`
  lists them.

v5 keeps its own catalogs unchanged. v0's original templates were English only.

| Version | English strings | Locale codes added by backporting | Total locale codes |
| --- | ---: | ---: | ---: |
| v3 | 547 | 20 | 105 |
| v4 | 650 | 17 | 105 |
| v4.7 | 1,394 | 0 | 106 |
| v5 | 1,466 | 0 | 106 |

## Check coverage

```sh
npm run translations                      # coverage of v4.7 strings and app labels, target locales
npm run translations -- --landing         # the same for every landing-page locale
npm run --silent translations -- --queue hi   # JSON worklist for one locale
```

The worklist lists missing, malformed and English-identical entries. Where an
older release has a matching translation, it includes that as a suggestion.
`--check` and `--check-landing` exit with a failure while any entry is left;
use them to confirm a locale is complete. Ordinary builds accept partial
catalogs and reject only invalid or out-of-date entries.

The target locale list is in `scripts/translation-campaign.mjs`.

## Translate Old Mastodon's own labels

1. Open or create `apps/adapter-i18n/messages/<code>.json`. Use the catalog
   code exactly as Mastodon names it (`de`, `pt-BR`, `zh-TW`, `sr-Latn`). One
   file serves every version that has that locale.
2. Copy keys from `en.json` and translate the values. Leave a key out instead
   of copying the English; missing keys fall back to English one at a time.
3. Keep every ICU argument (`{version}`, `{status}`, `{seconds}`, `{title}`,
   `{name}`) exactly as in English. For plurals, use the language's own
   [CLDR plural categories](https://cldr.unicode.org/index/cldr-spec/plural-rules).
4. Every key starts with `old_mastodon.`. The build rejects other keys and any
   change under `apps/vN/frontend/` or `upstream/`.

Write for someone who just wants an older Mastodon look. Avoid technical terms
such as instance, adapter, frontend or API. "Server" means the person's
Mastodon server.

## Translate the landing page

Edit `site/messages/<code>.json`. Keep every key and placeholder from
`en.json`. English is served at the site root and `versions/`; other locales use
lowercase directories such as `pt-br/` and `pt-br/versions/`. Check with
`node --test tests/unit/site.test.mjs`.

## Translate Mastodon strings (v4.7)

Save translations in `apps/v4.7/translation-overlays/<code>.json`. Use the
message ID as the key and store the exact English `source` with the translated
`message`:

```json
{
  "compose_form.publish": {
    "source": "Post",
    "message": "Publicar"
  }
}
```

Keep ICU arguments and rich-text tags. An entry may keep the English wording on
purpose for a name, key label or shared term. A string that was retired or
reworded after an older version needs its own translation in that version's
overrides.

## Fix an older version's translation

For gaps left after backporting, or a broken historical entry, add an override
in `apps/vN/locale-overrides/<code>.json`. Work from the newest older release
back toward v3, reusing a newer translation where the English and placeholders
match.

```json
{
  "status.example": {
    "source": "English text with the same {placeholders}",
    "message": "Corrected text with the same {placeholders}",
    "reason": "Historical entry had an unbalanced brace."
  }
}
```

The key must exist in that version's upstream `en.json`, the ICU arguments must
match it, and `reason` is required. `source` lets the build notice when the
English changes. Overrides take precedence over backports. For v3 and v4 the build
lists them under `overridden` in `dist/vN/locales/validation.json`.

## Machine translations

The landing page and Old Mastodon's own labels are machine-translated for
Arabic, Bengali, Chinese (`zh-CN`, `zh-HK`, `zh-TW`), French, German, Hindi,
Indonesian, Japanese, Korean, Marathi, Persian, Portuguese (`pt-BR`, `pt-PT`),
Punjabi, Russian, Spanish (`es`, `es-AR`, `es-MX`), Tamil, Telugu, Thai,
Turkish, Urdu and Vietnamese. So are the app labels for Filipino, Italian,
Malay, Malayalam, Dutch, Polish and Ukrainian, and some of the v4.7 overlays.
Review by a fluent speaker is welcome; open an issue or pull request.

## Known gaps in the historical catalogs

These original entries are malformed, so English shows instead:

| Version | Locale | Message IDs |
| --- | --- | --- |
| v3 | es, es-MX | emoji_button.not_found |
| v3 | he | lists.search; media_gallery.toggle_visible |
| v3 | it | timeline_hint.remote_resource_not_displayed |
| v4 | es, es-MX | emoji_button.not_found |
| v4 | he | lists.search |

A valid entry can still be untranslated English.

Formatting data follows Mastodon's original order: react-intl's locale data,
then Mastodon's custom locale data, then English. In v3 and v4, Silesian (`szl`)
and Tai (`tai`) have no formatting data and use English formatting. Sanskrit
(`sa`) has relative-time data but no plural function, so the build supplies
English plural rules. All three are marked `formattingFallback` in
`dist/vN/locales/manifest.json`. Don't invent plural rules for a language.

## Verify

```sh
npm run build
node --test tests/unit/locales.test.mjs tests/unit/adapter-i18n.test.mjs tests/unit/site.test.mjs
npx playwright test locales
PLAYWRIGHT_BROWSER=firefox npx playwright test locales
```

A build failure lists each bad key and the reason. The unit tests load every
built catalog and formatting module and check plural rules for a language with more than two plural forms. The
browser tests cover language detection, switching, regional French, Arabic
right-to-left layout and recovery when a language pack fails to load.

If a fix needs a change to an original frontend file, record it in
[the frontend patch ledger](frontend-patches.json).
