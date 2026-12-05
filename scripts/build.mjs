import { build } from 'esbuild';
import * as sass from 'sass';
import { mkdirSync, writeFileSync, cpSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { v1Compat } from './v1-compat.mjs';
import { modernCompat } from './modern-compat.mjs';
import { buildLocales, frontendRoot, loadAdapterCatalogs } from './locales.mjs';
import { buildV0 } from './build-v0.mjs';
import { buildV43 } from './build-v43.mjs';
import { buildVite } from './build-v5.mjs';
import { loadTranslationCampaign } from './translation-campaign.mjs';
import { addContentSecurityPolicies } from './content-security-policy.mjs';
const versions = JSON.parse(readFileSync('sources.json', 'utf8')).versions;
const adapterCatalogs = loadAdapterCatalogs(Object.keys(versions));
const adapterLanguages = Object.keys(adapterCatalogs.translations);
const translationCampaign = loadTranslationCampaign();
for (const version of Object.keys(versions)) {
  if (['v0', 'v4.3', 'v4.7', 'v5'].includes(version)) continue; // Built separately below.
  const out = `dist/${version}`;
  const app = resolve(`apps/${version}`);
  mkdirSync(`${out}/styles`, { recursive: true });
  const css = sass.compile(`${app}/style.scss`, { silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'] }).css;
  writeFileSync(`${out}/styles/style.css`, css);
  // The version's own light theme, where it had one (see site/appearance.js).
  if (existsSync(`${app}/style-light.scss`)) writeFileSync(`${out}/styles/style-light.css`, sass.compile(`${app}/style-light.scss`, { silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'] }).css);
  cpSync(`apps/${version}/frontend/images`, `${out}/images`, { recursive: true });
  if (['v2','v3','v4'].includes(version)) {
    cpSync(`apps/${version}/frontend/fonts`, `${out}/fonts`, {recursive:true});
    cpSync('node_modules/font-awesome/fonts', `${out}/fonts`, {recursive:true});
    cpSync(`upstream/${version}/public/emoji`, `${out}/emoji`, {recursive:true});
    cpSync(`upstream/${version}/public/sounds`, `${out}/sounds`, {recursive:true});
  }
  if (['v3','v4'].includes(version)) {
    cpSync(`upstream/${version}/public/ocr`, `${out}/ocr`, {recursive:true});
    mkdirSync(`${out}/assets`, {recursive:true});
    cpSync('node_modules/tesseract.js-core/tesseract-core.wasm', `${out}/assets/tesseract-core.wasm`);
  }
  if (version === 'v4') {
    // These two upstream images are identical in 4.0 and 4.3.
    for (const image of ['oops.gif', 'oops.png']) cpSync(`upstream/v4.3/public/${image}`, `${out}/${image}`);
  }
  if (version === 'v1') {
    cpSync('apps/v1/frontend/fonts', `${out}/fonts`, {recursive:true});
    cpSync('node_modules/font-awesome/fonts', `${out}/fonts`, {recursive:true});
    cpSync('node_modules/emojione/assets/svg', `${out}/emoji`, {recursive:true});
    cpSync('node_modules/emojione/assets/png', `${out}/emoji`, {recursive:true});
  }
  const localesPlugin=await buildLocales(version,out,adapterCatalogs,translationCampaign);
  await build({ entryPoints: [`${app}/main.jsx`], bundle: true, outfile: `${out}/app.js`, loader: { '.js': 'jsx', '.svg':'file', '.png':'file', '.jpg':'file' }, assetNames:'assets/[name]-[hash]', define: { 'process.env.NODE_ENV': '"production"', 'process.env.CDN_HOST':JSON.stringify('.') }, minify: !process.env.OLD_MASTODON_DEBUG,
    keepNames: true,
    plugins: [localesPlugin, version === 'v1' ? v1Compat() : modernCompat(version)],
  });
  writeFileSync(`${out}/index.html`, readFileSync(`${app}/index.html`, 'utf8').replaceAll('href="./style', 'href="./styles/style'));
  console.log(`Built ${version} (${versions[version].tag})`);
}
await buildV0(adapterLanguages);
await buildV43(translationCampaign);
// The 4.0 and 4.3 form styles resolve images/void.png from the stylesheet.
for (const version of ['v4', 'v4.3']) {
  cpSync(`dist/${version}/images/void.png`, `dist/${version}/styles/images/void.png`);
}
buildVite('v4.7');
buildVite('v5');
// Rails served this same-origin iframe for guest interactions.
for (const version of ['v4.3', 'v4.7', 'v5']) {
  await build({
    entryPoints: [`apps/${version}/app/javascript/entrypoints/remote_interaction_helper.ts`],
    bundle: true, minify: true, outfile: `dist/${version}/remote-interaction.js`,
  });
  cpSync('site/remote-interaction.html', `dist/${version}/remote-interaction.html`);
}
cpSync('LICENSE', 'dist/LICENSE');
cpSync('site/index.html', 'dist/index.html');
cpSync('site/old-mastodon.json', 'dist/old-mastodon.json', { force: false });
cpSync('site/app.webmanifest', 'dist/app.webmanifest');
for (const icon of ['android-chrome-192x192.png', 'android-chrome-512x512.png', 'apple-touch-icon-180x180.png']) {
  cpSync(`upstream/v4/app/javascript/icons/${icon}`, `dist/${icon}`);
}
cpSync('site/picker.css', 'dist/picker.css');
// Push notifications: one service worker for the whole site (apps/adapter-push).
cpSync('site/push-sw.js', 'dist/push-sw.js');
// Appearance (Auto / Dark / Light), loaded by every version's page.
cpSync('site/appearance.js', 'dist/appearance.js');
// The one page every sign-in returns to (apps/adapter-auth/signin.mjs).
cpSync('site/signed-in', 'dist/signed-in', { recursive: true });
// Client settings (site/settings): the page, and its script bundled with the shared modules it uses.
mkdirSync('dist/settings', { recursive: true });
cpSync('site/settings/index.html', 'dist/settings/index.html');
cpSync('site/settings/settings.css', 'dist/settings/settings.css');
// Every interface language any version has (its own catalogs), for the language choice.
const interfaceLanguages = new Set();
for (const version of Object.keys(versions).filter(version => version !== 'v0')) {
  const dir = `${frontendRoot(version)}/mastodon/locales`;
  for (const file of readdirSync(dir)) if (file.endsWith('.json') && file !== 'defaultMessages.json' && !file.startsWith('whitelist_')) interfaceLanguages.add(file.slice(0, -5));
}
await build({ entryPoints: ['site/settings/remote-preferences.js'], bundle: true, format: 'esm', outfile: 'dist/settings/remote-preferences.js', minify: true, target: 'es2022' });
await build({ entryPoints: ['site/settings/settings.mjs'], external: ['./remote-preferences.js'], bundle: true, format: 'esm', outfile: 'dist/settings/settings.js', minify: true, target: 'es2022', loader: { '.json': 'json' }, define: {
  __OLD_MASTODON_LANGUAGES__: JSON.stringify([...interfaceLanguages].sort()),
  __OLD_MASTODON_ADAPTER_LANGUAGES__: JSON.stringify(['en', ...adapterLanguages]),
} });
cpSync('site/previews', 'dist/previews', { recursive: true });
// The landing page's elephant: the waving one from 4.x's empty screens, with
// its light-theme ground shadow darkened for the dark page.
writeFileSync('dist/elephant.svg', readFileSync('upstream/v4.7/app/javascript/images/elephant_ui.svg', 'utf8')
  .replace('var(--color-shadow, #f2f2f7)', 'rgba(0,0,0,.35)'));
// Landing page: languages are the files in site/messages (English is the source).
const siteLanguages={name:'site-languages',setup(builder) {
  builder.onResolve({filter:/^old-mastodon:site-languages$/},()=>({path:'site-languages',namespace:'site-languages'}));
  builder.onLoad({filter:/.*/,namespace:'site-languages'},()=>({contents:`export default ${JSON.stringify(readdirSync('site/messages').filter(name=>name.endsWith('.json')).map(name=>name.slice(0,-5)).sort())};`,loader:'js'}));
}};
// Use the existing translated layout actions on the cards, too.
const layoutMessages = Object.fromEntries(Object.entries({ en: adapterCatalogs.english, ...adapterCatalogs.translations })
  .map(([code, catalog]) => [code, {
    switch_to_single: catalog['old_mastodon.layout.switch_to_single'],
    switch_to_multi: catalog['old_mastodon.layout.switch_to_multi'],
  }]));
await build({entryPoints:['site/picker.js'],bundle:true,format:'esm',outfile:'dist/picker.js',minify:true,plugins:[siteLanguages],
  define: { __OLD_MASTODON_LAYOUT_MESSAGES__: JSON.stringify(layoutMessages) },
});
// A stable, local script must run even if the entry module's own imports fail.
const recoveryMessages = Object.fromEntries(Object.entries(adapterCatalogs.english).filter(([id]) => id.startsWith('old_mastodon.update.')));
await build({ entryPoints: ['site/update-recovery.js'], outfile: 'dist/update-recovery.js', minify: true,
  define: { __RECOVERY_MESSAGES__: JSON.stringify(recoveryMessages) } });
cpSync('site/update-recovery.css', 'dist/update-recovery.css');
for (const version of ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7']) {
  const page = `dist/${version}/index.html`;
  const split = ['v4.3', 'v4.7'].includes(version);
  const recovery = `<link rel="stylesheet" href="../update-recovery.css"><script src="../update-recovery.js"${split ? ' data-split' : ''}></script>`;
  writeFileSync(page, readFileSync(page, 'utf8').replace('<script', recovery + '\n<script'));
}
addContentSecurityPolicies(Object.keys(versions));
writeFileSync('dist/.nojekyll', '');
