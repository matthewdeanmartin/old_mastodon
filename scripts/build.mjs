import { build } from 'esbuild';
import * as sass from 'sass';
import { mkdirSync, writeFileSync, cpSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { v1Compat } from './v1-compat.mjs';
import { modernCompat } from './modern-compat.mjs';
const versions = JSON.parse(readFileSync('sources.json', 'utf8')).versions;
for (const version of Object.keys(versions)) {
  const out = `dist/${version}`;
  const upstream = resolve(`apps/${version}/frontend/mastodon`);
  const app = resolve(`apps/${version}`);
  mkdirSync(`${out}/styles`, { recursive: true });
  const css = sass.compile(`${app}/style.scss`, { silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'] }).css;
  writeFileSync(`${out}/styles/style.css`, css);
  cpSync(`apps/${version}/frontend/images`, `${out}/images`, { recursive: true });
  if (['v2','v3'].includes(version)) {
    cpSync(`apps/${version}/frontend/fonts`, `${out}/fonts`, {recursive:true});
    cpSync('node_modules/font-awesome/fonts', `${out}/fonts`, {recursive:true});
    cpSync(`upstream/${version}/public/emoji`, `${out}/emoji`, {recursive:true});
    cpSync(`upstream/${version}/public/sounds`, `${out}/sounds`, {recursive:true});
  }
  if (version === 'v3') {
    cpSync('upstream/v3/public/ocr', `${out}/ocr`, {recursive:true});
    mkdirSync(`${out}/assets`, {recursive:true});
    cpSync('node_modules/tesseract.js-core/tesseract-core.wasm', `${out}/assets/tesseract-core.wasm`);
  }
  if (version === 'v1') {
    cpSync('apps/v1/frontend/fonts', `${out}/fonts`, {recursive:true});
    cpSync('node_modules/font-awesome/fonts', `${out}/fonts`, {recursive:true});
    cpSync('node_modules/emojione/assets/svg', `${out}/emoji`, {recursive:true});
    cpSync('node_modules/emojione/assets/png', `${out}/emoji`, {recursive:true});
  }
  await build({ entryPoints: [`${app}/main.jsx`], bundle: true, outfile: `${out}/app.js`, loader: { '.js': 'jsx', '.svg':'file', '.png':'file', '.jpg':'file' }, assetNames:'assets/[name]-[hash]', define: { 'process.env.NODE_ENV': '"production"', 'process.env.CDN_HOST':JSON.stringify(`/old_mastodon/${version}`) }, minify: true,
    keepNames: true,
    plugins: version === 'v1' ? [v1Compat()] : ['v2','v3'].includes(version) ? [modernCompat(version)] : [{ name: 'standalone-boundaries', setup(builder) {
      builder.onResolve({ filter: /(^|\/)initial_state$/ }, () => ({ path: `${app}/initial-state.js` }));
      builder.onResolve({ filter: /^mastodon\/containers\/poll_container$/ }, () => ({ path: `${app}/poll-fallback.jsx` }));
      builder.onResolve({ filter: /^mastodon\// }, args => ({ path: resolve(upstream, args.path.slice('mastodon/'.length) + '.js') }));
    } }],
  });
  writeFileSync(`${out}/index.html`, readFileSync(`${app}/index.html`, 'utf8').replace('./style.css', './styles/style.css'));
  console.log(`Built ${version} (${versions[version].tag})`);
}
cpSync('LICENSE', 'dist/LICENSE');
cpSync('site/index.html', 'dist/index.html');
cpSync('site/picker.css', 'dist/picker.css');
writeFileSync('dist/.nojekyll', '');
