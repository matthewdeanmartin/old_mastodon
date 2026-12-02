// Builds the Mastodon 5.0 interface as a static app under /old_mastodon/v5/.
// Based on upstream's vite.config.mts (upstream/v5), keeping the plugins the
// frontend source needs and dropping the Rails-specific ones (asset manifest,
// themes manifest, service worker, gzip, legacy polyfills).
import path from 'node:path';

import formatjs from '@formatjs/unplugin/vite';
import react from '@vitejs/plugin-react';
import postcssPresetEnv from 'postcss-preset-env';
import { defineConfig } from 'vite';
import svgr from 'vite-plugin-svgr';

const here = import.meta.dirname;
const jsRoot = path.resolve(here, 'app/javascript');
const cssAliasClasses: ReadonlyArray<string> = ['components', 'features'];

export default defineConfig({
  root: here,
  base: '/old_mastodon/v5/',
  envDir: here,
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
    outDir: path.resolve(here, '../../dist/v5'),
    emptyOutDir: true,
    assetsDir: 'assets',
    sourcemap: !!process.env.OLD_MASTODON_DEBUG,
    chunkSizeWarningLimit: 2 * 1024 * 1024,
    commonjsOptions: { transformMixedEsModules: true },
    assetsInlineLimit: (filePath) => (/\.woff2?$/.exec(filePath) ? false : undefined),
  },
  worker: { format: 'es' },
  plugins: [react(), formatjs(), svgr()],
});
