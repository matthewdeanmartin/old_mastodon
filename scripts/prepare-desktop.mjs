import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// Stage only the published files. Keep desktop changes out of the web artifact.
const staging = mkdtempSync(resolve('.desktop-stage-'));
try {
  const site = resolve(staging, 'old_mastodon');
  // A deployed superapp's registered HTTPS callback belongs to its web host.
  const hostedConfig = resolve('dist/old-mastodon.json');
  cpSync('dist', site, { recursive: true, filter: file => resolve(file) !== hostedConfig });
  cpSync('site/old-mastodon.json', resolve(site, 'old-mastodon.json'));
  const index = resolve(site, 'index.html');
  const html = readFileSync(index, 'utf8');
  writeFileSync(index, html.replace(/<div id="install-app"[\s\S]*?<\/details>\s*<\/div>/, '')
    .replace('<script src="./install.js" defer></script>', ''));
  // Tauri also requires a top-level index for its asset protocol.
  writeFileSync(resolve(staging, 'index.html'), '<!doctype html><meta http-equiv="refresh" content="0;url=./old_mastodon/">');
  rmSync(resolve('.desktop-assets'), { recursive: true, force: true });
  renameSync(staging, resolve('.desktop-assets'));
} finally {
  rmSync(staging, { recursive: true, force: true });
}
