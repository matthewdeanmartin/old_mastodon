// Mastodon 4.7 and 5.0 use React 19, TypeScript and Vite, so each has its own
// Yarn workspace in apps/<version> (Mastodon's own lockfile) instead of the
// shared package.json that v1–v4 use. Install with `npm run install:<version>`.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync } from 'node:fs';

export function buildVite(version) {
  const vite = `apps/${version}/node_modules/vite/bin/vite.js`;
  if (!existsSync(vite)) {
    throw new Error(`${version} dependencies are missing. Run \`npm run install:${version}\` first.`);
  }
  execFileSync(process.execPath, [vite, 'build', '--config', `apps/${version}/vite.config.mts`, '--logLevel', 'warn'], { stdio: 'inherit' });
  // Files the Rails server served from public/ (sounds, emoji images, OCR data).
  for (const folder of ['sounds', 'emoji', 'ocr']) cpSync(`upstream/${version}/public/${folder}`, `dist/${version}/${folder}`, { recursive: true });
  for (const image of ['loading.gif', 'loading.png', 'oops.gif', 'oops.png']) {
    if (existsSync(`upstream/${version}/public/${image}`)) cpSync(`upstream/${version}/public/${image}`, `dist/${version}/${image}`);
  }
  const tag = JSON.parse(readFileSync('sources.json', 'utf8')).versions[version].tag;
  console.log(`Built ${version} (${tag})`);
}

export const buildV5 = () => buildVite('v5');
