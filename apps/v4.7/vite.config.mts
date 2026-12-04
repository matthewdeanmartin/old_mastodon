// Builds the Mastodon 4.7 interface as a static app under /old_mastodon/v4.7/.
// Based on upstream's vite.config.mts (upstream/v4.7), keeping the plugins the
// frontend source needs and dropping the Rails-specific ones (asset manifest,
// themes manifest, service worker, gzip, legacy polyfills).
import path from 'node:path';

import formatjs from '@formatjs/unplugin/vite';
import react from '@vitejs/plugin-react';
import postcssPresetEnv from 'postcss-preset-env';
import { readFileSync, writeFileSync } from 'node:fs';

import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';
import { viteTranslationCampaign } from '../../scripts/translation-campaign.mjs';

const here = import.meta.dirname;
const upstreamTag: string = JSON.parse(readFileSync(path.resolve(here, '../../sources.json'), 'utf8')).versions['v4.7'].tag;
const jsRoot = path.resolve(here, 'app/javascript');
const cssAliasClasses: ReadonlyArray<string> = ['components', 'features'];

export default defineConfig({
  root: here,
  base: '/old_mastodon/v4.7/',
  envDir: here,
  define: { __OLD_MASTODON_UPSTREAM_VERSION__: JSON.stringify(upstreamTag.replace(/^v/, '')) },
  resolve: {
    alias: [
      { find: /^~\//, replacement: `${jsRoot}/` },
      { find: /^@\//, replacement: `${jsRoot}/` },
      { find: /^mastodon$/, replacement: `${jsRoot}/mastodon` },
      { find: /^mastodon\//, replacement: `${jsRoot}/mastodon/` },
      { find: /^images\//, replacement: `${jsRoot}/images/` },
      { find: /^styles\//, replacement: `${jsRoot}/styles/` },
      // The shared adapter-label helper lives outside this workspace; use this
      // workspace's intl-messageformat (native plural rules) for it.
      { find: /^intl-messageformat$/, replacement: path.resolve(here, 'node_modules/intl-messageformat/index.js') },
    ],
  },
  css: {
    modules: {
      // Same class names as upstream so Mastodon's CSS modules behave the same.
      generateScopedName(name, filename) {
        let prefix = '';
        const [parentDirName, dirName] = path
          .dirname(filename)
          .split(/[\\/]/) // Vite passes forward slashes, also on Windows
          .slice(-2)
          .map((dir) => dir.toLowerCase());
        if (parentDirName) {
          prefix = cssAliasClasses.includes(parentDirName) ? parentDirName.slice(0, 4) : parentDirName;
        }
        if (dirName) prefix = `${prefix}_${dirName}`;
        const baseName = path.basename(filename, `.module${path.extname(filename)}`);
        if (baseName !== 'styles' && baseName !== 'style') prefix = `${prefix}_${baseName}`;
        return `_${prefix}__${name}`;
      },
    },
    postcss: {
      plugins: [postcssPresetEnv({ features: { 'logical-properties-and-values': false } })],
    },
  },
  build: {
    outDir: path.resolve(here, '../../dist/v4.7'),
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: !!process.env.OLD_MASTODON_DEBUG,
    chunkSizeWarningLimit: 2 * 1024 * 1024,
    commonjsOptions: { transformMixedEsModules: true },
    assetsInlineLimit: (filePath) => (/\.woff2?$/.exec(filePath) ? false : undefined),
  },
  worker: { format: 'es' },
  plugins: [viteTranslationCampaign(), react(), formatjs(), svgr(), process.env.OLD_MASTODON_METAFILE ? bundledPackages() : null],
});

// `OLD_MASTODON_METAFILE=1`: write the npm packages that reach the browser to
// dist/v4.7/packages.json, to compare with `yarn npm audit` (see SECURITY.md).
function bundledPackages() {
  return {
    name: 'old-mastodon-bundled-packages',
    generateBundle(_, bundle) {
      const packages = new Set<string>();
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;
        for (const id of Object.keys(chunk.modules)) {
          const match = id.split('\\').join('/').match(/.*node_modules\/((?:@[^/]+\/)?[^/]+)/);
          if (match) packages.add(match[1]);
        }
      }
      writeFileSync(path.resolve(here, '../../dist/v4.7/packages.json'), JSON.stringify([...packages].sort(), null, 1));
    },
  };
}
