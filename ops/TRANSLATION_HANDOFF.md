# Translation and locale-data handoff

The owner requested reuse of historical translations, with new translation work
handed off rather than authored during the port. Do not rewrite the frozen upstream
catalogs. Adapter-label translations are additive overlays labelled as machine
translation. See [Sprint 13.1](../spec/SPRINT_13.md#131--adapter-catalog-additive-overlay).

## What already works

Each version loads its own original React Intl messages and formatting data:
v1 has 31 catalogs, v2 56, v3 85, and v4 88. Counts exclude defaultMessages and
whitelist metadata. Catalogs are discovered during the build, so the language
picker cannot accidentally advertise a language absent from that version.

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

The landing page now has a language dropdown and browser detection like the
apps. Its English text is `site/messages/en.json` (kept identical to
`site/index.html` by a unit test). Each `site/messages/<code>.json` that exists
appears in the dropdown automatically, named in its own language; missing keys
show English.

The landing page uses the same 26 locale codes as the adapter catalogs
(`de`, `pt-BR`, `zh-TW`, …). Each translation covers the 34 keys in
`site/messages/en.json`. Run `node --test tests/unit/site.test.mjs` to check
that translations have known keys and nonempty text.

New strings since Sol's last pass: `old_mastodon.sign_in.browse` and
`old_mastodon.sign_in.browse_unavailable` (app
catalog) and `preview_hint`, `preview_caption`, `guest_intro`, `guest_note`,
`language`, `browser_language` (landing page). `preview_caption` keeps the
`{version}` placeholder. The insecure-server message
(`old_mastodon.session.https_required`) also changed.

Translated by Claude on 2026-12-02 (machine translation, unreviewed, matching
Sol's register per language): `old_mastodon.sign_in.browse`,
`old_mastodon.sign_in.browse_unavailable` and the https wording of
`old_mastodon.session.https_required` in all 26 app catalogs, and
`preview_hint`, `preview_caption`, `guest_intro`, `guest_note` on the landing page.
Sol's existing landing-page translations were kept as they were. Sol may revise
any of these.

Language order everywhere: a version's own choice, then the landing page's
choice (`old-mastodon:locale` in the browser), then the browser's languages,
then English.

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
6. These are machine translations. Record each language here as
   "machine-translated, unreviewed". Don't describe a language as reviewed or
   complete.

### Repairing malformed historical strings

To fix a historical string listed below, add
`apps/vN/locale-overrides/<code>.json` for that version:

```json
{
  "status.example": {
    "message": "Corrected text with the same {placeholders}",
    "reason": "Historical entry had an unbalanced brace."
  }
}
```

The key must exist in that version's upstream `en.json`, the ICU arguments must
match it, and `reason` is required. The upstream JSON stays untouched; the build
records repaired keys under `overridden` in `dist/vN/locales/validation.json`.

### Still to do

- Supply formatting data where noted below. Do not invent plural rules or treat
  English fallback as complete language support.
- Commit or push only when the owner explicitly asks; no co-signatures.

### Translation status

| Language | Catalog codes | Status |
|---|---|---|
| Arabic | `ar` | Landing page and adapter, machine-translated, unreviewed |
| Bengali | `bn` | Landing page and adapter, machine-translated, unreviewed |
| Chinese | `zh-CN`, `zh-HK`, `zh-TW` | Landing page and adapter, machine-translated, unreviewed |
| French | `fr` | Landing page and adapter, machine-translated, unreviewed |
| German | `de` | Landing page and adapter, machine-translated, unreviewed |
| Hindi | `hi` | Landing page and adapter, machine-translated, unreviewed |
| Indonesian | `id` | Landing page and adapter, machine-translated, unreviewed |
| Japanese | `ja` | Landing page and adapter, machine-translated, unreviewed |
| Korean | `ko` | Landing page and adapter, machine-translated, unreviewed |
| Marathi | `mr` | Landing page and adapter, machine-translated, unreviewed |
| Persian | `fa` | Landing page and adapter, machine-translated, unreviewed |
| Portuguese | `pt-BR`, `pt-PT` | Landing page and adapter, machine-translated, unreviewed |
| Punjabi (Gurmukhi) | `pa` | Landing page and adapter, machine-translated, unreviewed |
| Russian | `ru` | Landing page and adapter, machine-translated, unreviewed |
| Spanish | `es`, `es-AR`, `es-MX` | Landing page and adapter, machine-translated, unreviewed |
| Tamil | `ta` | Landing page and adapter, machine-translated, unreviewed |
| Telugu | `te` | Landing page and adapter, machine-translated, unreviewed |
| Thai | `th` | Landing page and adapter, machine-translated, unreviewed |
| Turkish | `tr` | Landing page and adapter, machine-translated, unreviewed |
| Urdu | `ur` | Landing page and adapter, machine-translated, unreviewed |
| Vietnamese | `vi` | Landing page and adapter, machine-translated, unreviewed |

All 26 adapter locale files follow the current 36-key English catalog.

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

| Version | Locale | Message identifiers requiring review |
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
Review Arabic and Russian screenshots produced by the tests. Add coverage for
each newly repaired formatting rule and each translated adapter surface. Keep
the original-source preservation tests passing; document any unavoidable original
code patch in ops/frontend-patches.json.
