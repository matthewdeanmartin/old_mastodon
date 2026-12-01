# Translation and locale-data handoff

The owner requested reuse of historical translations, with new translation work
handed off rather than authored during the port. Do not rewrite the frozen upstream
catalogs or generate translations automatically.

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

## Work to hand off

1. Extract the port's new English labels into an adapter-message catalog outside
   frontend/. Give them stable identifiers, then supply reviewed translations.
   Begin with Russian. Reuse a historical message only when its meaning matches;
   a posting-language control is not an interface-language control.
2. Cover main.jsx (sign-in, loading, authorization explanation, footer),
   language-select.jsx (Language, Interface language, Browser preference, load
   failure, Retry), layout-switch.jsx, server-link.jsx,
   server-notification.jsx, compatibility.js and session.js error messages in
   each apps/v1–v4 directory. The root site/index.html also needs a separate
   localization pass. Those additions currently remain English.
3. Repair the historical malformed messages listed below as reviewed overrides
   outside the original trees. Preserve all ICU argument names, plural/select
   branches and escaping. Compare with the same version's en.json; newer Mastodon
   catalogs can use different identifiers or placeholders.
4. Supply reviewed formatting data where noted below. Do not invent plural rules
   or treat English fallback as complete language support.
5. Return the catalogs, reviewer/language information, placeholder checks and
   screenshots. Commit/push only when the owner explicitly asks; no co-signatures.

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
