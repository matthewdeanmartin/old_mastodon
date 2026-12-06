// Builds v0, the reconstructed 2016 interface: the original stylesheet compiled
// with Sass (plus the Rails image-url() helper it used), the original images,
// locally served fonts, and the React reconstruction in apps/v0.
import { build } from 'esbuild';
import * as sass from 'sass';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const app = resolve('apps/v0');
const requireV0 = createRequire(resolve(app, 'package.json'));
const out = resolve('dist/v0');

export async function buildV0(adapterLanguages) {
  mkdirSync(resolve(out, 'styles'), { recursive: true });
  const css = sass.compile(resolve(app, 'style.scss'), {
    loadPaths: [resolve(app, 'frontend/assets/stylesheets'), resolve('node_modules/font-awesome/scss')],
    silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'],
    // sass-rails' image-url(): asset paths relative to the compiled stylesheet.
    functions: { 'image-url($path)': ([path]) => new sass.SassString(`url("../images/${path.assertString('path').text}")`, { quotes: false }) },
  }).css;
  writeFileSync(resolve(out, 'styles/style.css'), css);
  cpSync(resolve(app, 'frontend/assets/images'), resolve(out, 'images'), { recursive: true });
  cpSync(resolve(app, 'background-1600.webp'), resolve(out, 'images/background-1600.webp'));
  cpSync(resolve(app, 'background-glacier.webp'), resolve(out, 'images/background-glacier.webp'));
  mkdirSync(resolve(out, 'locales'), { recursive: true });
  for (const code of adapterLanguages) {
    cpSync(resolve('apps/adapter-i18n/messages', code + '.json'), resolve(out, 'locales', code + '.json'));
  }
  mkdirSync(resolve(out, 'fonts'), { recursive: true });
  cpSync('node_modules/font-awesome/fonts', resolve(out, 'fonts'), { recursive: true });
  for (const file of ['roboto/roboto-regular-webfont.woff2', 'roboto/roboto-italic-webfont.woff2', 'roboto/roboto-medium-webfont.woff2', 'roboto-mono/robotomono-regular-webfont.woff2']) {
    cpSync(resolve('apps/v4/frontend/fonts', file), resolve(out, 'fonts', file.split('/')[1]));
  }
  await build({
    entryPoints: [resolve(app, 'main.jsx')], bundle: true, outfile: resolve(out, 'app.js'),
    jsx: 'automatic',
    // npm may hoist router dependencies alongside the historical React runtime.
    alias: Object.fromEntries(['react', 'react-dom'].map(name => [name, dirname(requireV0.resolve(name + '/package.json'))])),
    loader: { '.js': 'jsx' }, define: {
      'process.env.NODE_ENV': '"production"',
      __OLD_MASTODON_ADAPTER_LANGUAGES__: JSON.stringify(adapterLanguages),
    },
    minify: !process.env.OLD_MASTODON_DEBUG, logLevel: 'warning',
  });
  writeFileSync(resolve(out, 'index.html'), readFileSync(resolve(app, 'index.html'), 'utf8'));
  console.log('Built v0 (2016-08-18, reconstructed)');
}
