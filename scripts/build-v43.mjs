// Mastodon 4.3 was built with Webpack 4, which does not run cleanly on current
// Node. Build its unmodified source with esbuild instead, reproducing the parts
// of upstream's config/webpack (upstream/v4.3) the frontend relies on:
// `@/` and bare `mastodon/…` imports, SVGR for icon SVGs, file URLs for other
// assets, Tesseract worker files, and the build-time emoji table.
// Dependencies come from 4.3's own Yarn workspace: `npm run install:v4.3`.
import { build } from 'esbuild';
import * as sass from 'sass';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { catalogTransform } from './translation-campaign.mjs';
import { loadOverrides } from './locales.mjs';

const VERSION = 'v4.3';
const app = resolve('apps/v4.3');
const js = resolve(app, 'app/javascript');
const out = resolve('dist/v4.3');
const appRequire = createRequire(resolve(app, 'package.json'));

export function v43Compat(campaign) {
  return { name: 'v4.3-webpack-compat', setup(builder) {
    if (campaign) {
      const applyTranslations = catalogTransform(VERSION, campaign, loadOverrides(VERSION));
      builder.onLoad({ filter: /[\\/]mastodon[\\/]locales[\\/][^\\/]+\.json$/ }, args => {
        const contents = applyTranslations(args.path);
        if (contents) return { contents, loader: 'json' };
      });
    }
    const SOURCE_ROOTS = /^(mastodon|images|styles|fonts|material-icons|svg-icons|entrypoints)(\/|$)/;
    const resolveFromSource = (path, kind) => builder.resolve(`./${path}`, { resolveDir: js, kind });
    // `@/x` and Webpack's `resolve.modules` entry for app/javascript.
    builder.onResolve({ filter: /^@\// }, args => resolveFromSource(args.path.slice(2).replace(/\?react$/, ''), args.kind));
    builder.onResolve({ filter: SOURCE_ROOTS }, args => args.pluginData?.fromSource ? undefined : resolveFromSource(args.path.replace(/\?react$/, ''), args.kind));
    builder.onResolve({ filter: /\.svg\?react$/ }, args => builder.resolve(args.path.replace(/\?react$/, ''), { resolveDir: args.resolveDir, kind: args.kind }));
    // Upstream catalog codes for the language picker.
    builder.onResolve({ filter: /^old-mastodon:v4\.3-locales$/ }, () => ({ path: 'locales', namespace: 'v4.3-locales' }));
    builder.onLoad({ filter: /.*/, namespace: 'v4.3-locales' }, () => {
      const codes = readdirSync(resolve(js, 'mastodon/locales'))
        .filter(name => name.endsWith('.json') && name !== 'defaultMessages.json' && !name.startsWith('whitelist_'))
        .map(name => name.slice(0, -5)).sort();
      return { contents: `export default ${JSON.stringify(codes)};`, loader: 'js' };
    });
    // Shared adapter labels use this workspace's intl-messageformat (native plurals).
    builder.onResolve({ filter: /^intl-messageformat$/ }, () => ({ path: appRequire.resolve('intl-messageformat') }));
    // Icon SVGs become React components, as @svgr/webpack did (svgo off, titleProp on).
    builder.onLoad({ filter: /[\\/](material-icons|svg-icons)[\\/].+\.svg$/ }, async args => {
      const svgr = appRequire('@svgr/core').default;
      const code = await svgr(readFileSync(args.path, 'utf8'), { svgo: false, titleProp: true, plugins: [appRequire.resolve('@svgr/plugin-jsx')] }, { filePath: args.path });
      return { contents: code, loader: 'jsx', resolveDir: dirname(args.path) };
    });
    builder.onResolve({ filter: /^tesseract\.js(-core)?\/.+\.(js|wasm)$/ }, args => ({ path: appRequire.resolve(args.path), namespace: 'worker-file' }));
    builder.onLoad({ filter: /.*/, namespace: 'worker-file' }, args => ({ contents: readFileSync(args.path), loader: 'file' }));
    builder.onLoad({ filter: /emoji_compressed\.js$/ }, args => {
      // The @preval module runs at build time with 4.3's pinned emoji data.
      const localRequire = createRequire(args.path), module = { exports: {} };
      new Function('require', 'module', 'exports', readFileSync(args.path, 'utf8'))(localRequire, module, module.exports);
      return { contents: `module.exports = ${JSON.stringify(module.exports)}`, loader: 'js' };
    });
  } };
}

export async function buildV43(campaign) {
  if (!existsSync(resolve(app, 'node_modules/react'))) {
    throw new Error('v4.3 dependencies are missing. Run `npm run install:v4.3` first.');
  }
  mkdirSync(resolve(out, 'styles'), { recursive: true });
  const sassOptions = {
    loadPaths: [resolve(js, 'styles'), resolve(app, 'node_modules')],
    silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'legacy-js-api', 'slash-div'],
  };
  const css = sass.compile(resolve(app, 'style.scss'), sassOptions).css;
  writeFileSync(resolve(out, 'styles/style.css'), css);
  // Mastodon 4.3's own light theme (see site/appearance.js).
  writeFileSync(resolve(out, 'styles/style-light.css'), sass.compile(resolve(app, 'style-light.scss'), sassOptions).css);
  // Stylesheet URLs are relative ("../images/…", "../fonts/…").
  cpSync(resolve(js, 'images'), resolve(out, 'images'), { recursive: true });
  cpSync(resolve(js, 'fonts'), resolve(out, 'fonts'), { recursive: true });
  for (const folder of ['emoji', 'sounds', 'ocr']) cpSync(`upstream/v4.3/public/${folder}`, resolve(out, folder), { recursive: true });
  for (const image of ['oops.gif', 'oops.png']) cpSync(`upstream/v4.3/public/${image}`, resolve(out, image));

  const result = await build({
    entryPoints: { app: resolve(app, 'main.jsx') },
    bundle: true, splitting: true, format: 'esm', outdir: out,
    // File-loader URLs are used by the document (images and OCR workers).
    // Keep the importing chunks beside index.html so both resolve ./assets/.
    chunkNames: '[name]-[hash]', assetNames: 'assets/[name]-[hash]',
    loader: { '.js': 'jsx', '.png': 'file', '.jpg': 'file', '.gif': 'file', '.svg': 'file', '.woff': 'file', '.woff2': 'file', '.mp3': 'file', '.ogg': 'file', '.wasm': 'file' },
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    minify: !process.env.OLD_MASTODON_DEBUG, keepNames: true, logLevel: 'warning',
    plugins: [v43Compat(campaign)],
    metafile: !!process.env.OLD_MASTODON_METAFILE,
  });
  // `OLD_MASTODON_METAFILE=1` records which packages reach the browser (for audits).
  if (result.metafile) writeFileSync(resolve(out, 'meta.json'), JSON.stringify(result.metafile));
  writeFileSync(resolve(out, 'index.html'), readFileSync(resolve(app, 'index.html'), 'utf8'));
  console.log('Built v4.3 (v4.3.23)');
}
