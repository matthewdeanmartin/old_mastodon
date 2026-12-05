# Translation and locale-data handoff

Reuse historical translations where they fit and translate the remaining text. Keep the frozen
upstream catalogs intact. Store new app labels and Mastodon translations in
their overlay catalogs. See [Sprint 13.1](../spec/SPRINT_13.md#131--adapter-catalog-additive-overlay).

## What already works

Each version loads its own original React Intl messages and formatting data:
v1 has 31 catalogs, v2 56, v3 85, and v4 88. Counts exclude defaultMessages and
whitelist metadata. The build also adds compatible translations from later
pinned Mastodon releases for locale codes missing in v1–v4.

| Version | English strings | Added locale codes | Total locale codes |
| --- | ---: | ---: | ---: |
| v1 | 209 | 75 | 106 |
| v2 | 386 | 50 | 106 |
| v3 | 547 | 20 | 105 |
| v4 | 650 | 17 | 105 |
| v4.3 | 887 | 0 | 107 |
| v4.7 | 1,394 | 0 | 106 |
| v5 | 1,466 | 0 | 106 |

The build prefers the closest release with a usable translation. It requires
an identical message ID, identical English wording, and compatible ICU
arguments. It uses only existing Mastodon translations. A regional catalog
can also inherit the older release's base-language strings. Remaining text
uses the older release's English. See the `backported` entries in each
`dist/vN/locales/manifest.json` for the exact locale codes. Klingon (`tlh`)
has no reusable translations for v1–v4. v0's original templates were English
only. The v4.3, v4.7 and v5 catalogs already share all of v5's locale codes.

## v4.7 translation workflow

The first 30 targets cover widely used languages, with one locale per language
and English as the source. The list lives in `scripts/translation-campaign.mjs`.
Gujarati is absent from the pinned v4.7 catalogs. This round uses existing
locale codes, including Kannada and Malayalam.

1. Run `npm run translations` for per-locale coverage of the v4.7 Mastodon
   interface and Old Mastodon's shared app labels.
2. Run `npm run --silent translations -- --queue hi` for a JSON worklist for a
   locale. It lists missing, malformed, and English-identical entries, and
   includes a suggestion from an older release when the ID, English wording,
   and placeholders match.
3. Save Mastodon translations in `apps/v4.7/translation-overlays/<code>.json`.
   Use each message ID as the key and store its exact English `source` and
   translated `message`. Keep the ICU arguments and rich-text tags. An entry
   can deliberately keep the English wording for a name, key label, or
   other shared term. Save app-label translations under
   `apps/adapter-i18n/messages/<code>.json` using that directory's English
   keys. The landing page has its own catalogs.
4. Run `npm run translations -- --check` when assessing completion. It exits
   with a failure while any of the 30 locales has entries left. Regular builds
   accept partial progress and reject invalid overlays or stale source text.

Run `npm run translations -- --landing` for v4.7 app coverage of every locale
listed on the landing page. `--check-landing` requires each of those app
catalogs to be complete. The standard report measures the original 30 locales.

`npm run build` applies translation overlays to v4.7 and fills gaps in
v1–v4.3 from usable v4.7 translations when the English ID and wording match
and the older formatter can use the result. Existing valid translations and
explicit historical repairs take precedence. Retired or reworded strings
need a separate older-version translation. The v5 build keeps its catalogs.

The first v4.7 batch combines reused Mastodon translations, confirmed shared
terms and new machine translations. The new Filipino, Italian, Malay,
Malayalam, Dutch, Polish and Ukrainian app-label catalogs are also
machine-translated. Use the coverage check and build to validate the catalogs.

Selection order is the saved local interface language, then navigator.languages
in order, then English. Regional preferences resolve to available catalogs;
Chinese scripts/regions and the historical Norwegian/Portuguese names have
explicit matching. The picker is available before login and in the application
footer. Choosing Browser preference removes the override. The choice is saved
per frontend version in that browser, independently of account and instance.

This does not read the server's private web-interface language preference.
Account source.language is a posting-language preference, not evidence of the
desired interface language. Do not use it to silently change the UI or change
the language assigned to new posts when the interface picker changes.

The selected pack loads before importing the original application, because some
original modules capture getLocale() at import time. Switching languages reloads
the application. The browser loads only the selected pack; English fallback is
bundled. Document lang/dir and the original body.rtl styles follow the selection.
No shared runtime client was introduced.

## Translating port-owned text

The port's own labels are now in one shared English catalog,
`apps/adapter-i18n/messages/en.json`. It covers the sign-in screen, loading text,
footer, language picker, layout switch, server links, the embed dialog, newer-
notification and post notices, the rate-limit message and session errors, for all
six versions.

### Landing page

Each catalog under `site/messages/` produces a picker and an illustrated comparison. English uses the project root and `versions/`. Other locales use lowercase directories such as `pt-br/` and `pt-br/versions/`. The build renders the full text, native language links and reading direction into HTML. Keep all keys and placeholders from `en.json`. Run `node --test tests/unit/site.test.mjs` to check the catalogs.

An explicit page URL keeps its language. The picker offers the browser or saved language as a link and recognizes old `?lang=` bookmarks. Selecting a language in the dropdown also sets the shared app preference (`old-mastodon:locale`). Opening a language link alone leaves that preference intact. Inside a client, its version-specific choice takes precedence over the shared preference, browser languages and English fallback.

### Adding translations

1. Create `apps/adapter-i18n/messages/<code>.json`. Use the upstream catalog code
   exactly as its file is named under `apps/vN/frontend/mastodon/locales/` (for
   example `ru`, `pt-BR`, `zh-TW`, `sr-Latn`). One file serves every version that
   has that catalog. Begin with Russian.
2. Copy keys from `en.json` and translate the values. Leave a key out rather than
   copying the English text; missing keys fall back to English one at a time.
3. Keep every ICU argument name (`{version}`, `{status}`, `{seconds}`, `{title}`,
   `{name}`) exactly as in English. For plurals, keep the argument and
   use that language's categories, for example Russian `one`, `few`, `many`,
   `other`.
4. Never edit anything under `apps/vN/frontend/` or `upstream/`, and never add a
   key without the `old_mastodon.` prefix. The build rejects files that break
   these rules.
5. Run `npm run build` and `node --test tests/unit/*.test.mjs`. A build failure
   lists each bad key and the reason.
6. Record added machine translations here. Use the coverage check to measure
   completeness.

### Filling historical translation gaps

For gaps that remain after automatic backporting, work from the newest older release
toward v1. Reuse a newer translation when the English wording and
placeholders match. Translate wording specific to the older version in
`apps/vN/locale-overrides/<code>.json`:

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
match it, and `reason` is required. Include `source` so the build can detect
changes to the English wording. Historical entries take precedence over
automatic backports. The original catalogs stay intact. For v1–v4, the build
records these entries under `overridden` in `dist/vN/locales/validation.json`.

### Still to do

- Supply formatting data where noted below. Do not invent plural rules or treat
  English fallback as complete language support.
- Commit or push only when the owner explicitly asks; no co-signatures.

### Translation status

| Language | Catalog codes | Status |
|---|---|---|
| Arabic | `ar` | Landing page and adapter, machine-translated |
| Bengali | `bn` | Landing page and adapter, machine-translated |
| Chinese | `zh-CN`, `zh-HK`, `zh-TW` | Landing page and adapter, machine-translated |
| French | `fr` | Landing page and adapter, machine-translated |
| German | `de` | Landing page and adapter, machine-translated |
| Hindi | `hi` | Landing page and adapter, machine-translated |
| Indonesian | `id` | Landing page and adapter, machine-translated |
| Japanese | `ja` | Landing page and adapter, machine-translated |
| Korean | `ko` | Landing page and adapter, machine-translated |
| Marathi | `mr` | Landing page and adapter, machine-translated |
| Persian | `fa` | Landing page and adapter, machine-translated |
| Portuguese | `pt-BR`, `pt-PT` | Landing page and adapter, machine-translated |
| Punjabi (Gurmukhi) | `pa` | Landing page and adapter, machine-translated |
| Russian | `ru` | Landing page and adapter, machine-translated |
| Spanish | `es`, `es-AR`, `es-MX` | Landing page and adapter, machine-translated |
| Tamil | `ta` | Landing page and adapter, machine-translated |
| Telugu | `te` | Landing page and adapter, machine-translated |
| Thai | `th` | Landing page and adapter, machine-translated |
| Turkish | `tr` | Landing page and adapter, machine-translated |
| Urdu | `ur` | Landing page and adapter, machine-translated |
| Vietnamese | `vi` | Landing page and adapter, machine-translated |

The adapter English catalog contains 84 labels.

Style for retranslation: plain words for someone who just wants to use an older
Mastodon look. No technical terms such as instance, adapter, frontend or API.
"Server" means the user's Mastodon server.

The version's historical catalog inventory determines whether the overlay is
available.

## Historical malformed strings

The build validates messages using the exact formatter resolved by the pinned
React Intl package. Invalid or empty entries are omitted from the emitted pack,
allowing the same-version English message to take over. Original JSON remains
unchanged. Every build emits dist/vN/locales/validation.json with exact keys.

| Version | Locale | Message identifiers with malformed translations |
| --- | --- | --- |
| v1 | he | media_gallery.toggle_visible; video_player.toggle_sound; video_player.toggle_visible |
| v2 | he | media_gallery.toggle_visible |
| v2 | oc | trends.count_by_accounts |
| v2 | sq | search_results.total; trends.count_by_accounts |
| v3 | es, es-MX | emoji_button.not_found |
| v3 | he | lists.search; media_gallery.toggle_visible |
| v3 | it | timeline_hint.remote_resource_not_displayed |
| v4 | es, es-MX | emoji_button.not_found |
| v4 | he | lists.search |

There are 15 invalid entries across these version/catalog combinations. Historical
catalogs also contain untranslated English text: a syntactically valid entry does
not prove translation completeness.

## Formatting gaps

The upstream locale-pack generator first used react-intl/locale-data, then the
original custom locale data, then English. We retain that order. In v3/v4, szl
(Silesian) and tai (Tai languages) have no formatting data, so they use that
English fallback. The archived sa (Sanskrit) data has relative-time fields but no
plural function. The build supplies the English plural function to prevent a
runtime failure while retaining its original fields. All three are marked
formattingFallback in dist/vN/locales/manifest.json. Their messages still load;
their formatting is explicitly incomplete. Other historical translations can
also have incomplete relative-time wording.

## Verification

```bash
npm run build
node --test tests/unit/locales.test.mjs
npx playwright test locales
PLAYWRIGHT_BROWSER=firefox npx playwright test locales
npm test
npm run report:compatibility
```

Unit checks load every emitted catalog and formatting module, verify fallback
reports and exercise the original Russian one/few/many rules. Browser checks cover
Russian preference detection, explicit overrides/reload, regional French,
Arabic direction, Japanese switching, and failed asset recovery without logout.
Add test coverage for newly repaired formatting rules and translated adapter
surfaces. Keep
the original-source preservation tests passing; document any unavoidable original
code patch in ops/frontend-patches.json.
