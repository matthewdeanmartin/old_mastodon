// Mastodon 5.0 uses React 19, TypeScript and Vite, so it has its own Yarn
// workspace in apps/v5 (Mastodon's own lockfile) instead of the shared
// package.json that v1–v4 use. Install it with `npm run install:v5`.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';

export function buildV5() {
  const vite = 'apps/v5/node_modules/vite/bin/vite.js';
  if (!existsSync(vite)) {
    throw new Error('v5 dependencies are missing. Run `npm run install:v5` first.');
  }
  execFileSync(process.execPath, [vite, 'build', '--config', 'apps/v5/vite.config.mts', '--logLevel', 'warn'], { stdio: 'inherit' });
  // Files the Rails server served from public/ (sounds, emoji images, OCR data).
  for (const folder of ['sounds', 'emoji', 'ocr']) cpSync(`upstream/v5/public/${folder}`, `dist/v5/${folder}`, { recursive: true });
  for (const image of ['loading.gif', 'loading.png', 'oops.gif', 'oops.png']) cpSync(`upstream/v5/public/${image}`, `dist/v5/${image}`);
  const tag = JSON.parse(readFileSync('sources.json', 'utf8')).versions.v5.tag;
  console.log(`Built v5 (${tag})`);
}
