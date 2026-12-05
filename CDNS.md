# Content delivery networks

The static client serves its JavaScript, styles, fonts, icons, standard emoji and OCR files from the site hosting Old Mastodon. A Caddy installation under `/xyzzy/`, for example, serves v1's emoji from `/xyzzy/v1/emoji/`. No public asset CDN needs to be configured for a self-hosted installation.

## Public hosts found in the clients and their baselines

| Host | Versions and original purpose | Where the port gets the asset |
| --- | --- | --- |
| `fonts.googleapis.com` | The original v0 stylesheet imported Google Fonts CSS for Roboto and Roboto Mono. Google Fonts ordinarily serves the font binaries through `fonts.gstatic.com`. | v0 declares local font faces and the build copies the WOFF2 files into `v0/fonts/`. [Port stylesheet](apps/v0/style.scss) |
| `cdn.jsdelivr.net` | v1's EmojiOne library includes default PNG and SVG URLs under `/emojione/assets/`. | The picker uses the version's local PNGs and post text uses its local SVGs. [Picker](apps/v1/frontend/mastodon/features/compose/components/emoji_picker_dropdown.js) · [Post emoji](apps/v1/frontend/mastodon/emoji.js) |
| `unpkg.com` | The emoji-mart libraries in v2, v3, v4, v4.3, v4.7 and v5 include default `emoji-datasource-*` sprite URLs. | The pickers supply a local sprite sheet under each version's `emoji/` directory. [v2 picker](apps/v2/frontend/mastodon/features/compose/components/emoji_picker_dropdown.js) · [v4.7 picker](apps/v4.7/app/javascript/mastodon/features/emoji/emoji_picker.tsx) |
| `unpkg.com` and `tessdata.projectnaptha.com` | Tesseract in v3, v4 and v4.3 includes UNPKG defaults for its OCR worker and core, and a Project Naptha default for language data. | The image text-detection action supplies bundled worker and core URLs and loads English data from the version's `ocr/lang-data/`. [v3 OCR options](apps/v3/frontend/mastodon/features/ui/components/focal_point_modal.js) · [v4.3 OCR options](apps/v4.3/app/javascript/mastodon/features/ui/components/focal_point_modal.jsx) |
| `cdn.jsdelivr.net` | Tesseract in v4.7 and v5 includes npm CDN defaults for `tesseract.js`, `tesseract.js-core` and `@tesseract.js-data`. | The alt-text dialog passes URLs for the bundled worker and core and the local English language data when the user selects text detection. [v4.7 OCR options](apps/v4.7/app/javascript/mastodon/features/alt_text_modal/index.tsx) · [v5 OCR options](apps/v5/app/javascript/mastodon/features/alt_text_modal/index.tsx) |

The inherited `cdn-host` setting resolves to the local version folder. Font Awesome, Material icons and the versioned sound files also ship with the site. No Google Analytics, Tag Manager or external analytics loader was identified in the shipped client assets. [Legacy build](scripts/build.mjs) · [v4.3 build](scripts/build-v43.mjs) · [v4.7 and v5 build](scripts/build-v5.mjs)

## Requests that depend on the deployment or account

- A host can put its entire static site behind a CDN. Those assets still use the site's own URLs.
- The user's home server supplies API and streaming endpoints and URLs for avatars, headers, **custom** emoji, post attachments and preview images. Those media URLs can point to the server's object storage or CDN. Embedded players can also load resources from the publisher. The set of hosts varies with the account and timeline.
- Following **Get the app**, **Documentation** or another external link opens that site's page. It can then load its own resources.
- Dependency installation and CI download packages and test browsers on the build machine. For example, npm uses its registry and Playwright can download Chromium. Serving the resulting `dist/` directory requires only the built files. [Package lock](package-lock.json) · [Pages workflow](.github/workflows/pages.yml)

To refresh this inventory, build with `npm run build`, search the emitted HTML, CSS, JavaScript and worker files in `dist/` for external URLs, and trace each asset URL to its caller. An unused library default can survive bundling. To check runtime behavior, inspect requests when opening the emoji picker and running image text detection as well as when loading a page.
