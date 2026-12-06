import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const reference = resolve(process.argv[2] || resolve(root, '../REFERENCE/mastodon'));
const manifest = JSON.parse(readFileSync(resolve(root, 'sources.json'), 'utf8'));
// Built versions, plus retired versions kept only as translation donors.
for (const [version, source] of Object.entries({ ...manifest.versions, ...manifest.translationDonors })) {
  const publicAssets = ['v3','v4'].includes(version) ? ['public/emoji','public/sounds'] : [];
  if (['v3','v4'].includes(version)) publicAssets.push('public/ocr');
  const paths = source.paths || ['app/javascript', 'config/webpack', 'package.json', 'yarn.lock', 'LICENSE', ...publicAssets];
  const listing = execFileSync('git', ['-C', reference, 'ls-tree', '-r', source.commit, '--', ...paths], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  let count = 0;
  for (const line of listing.trim().split('\n')) {
    const [, hash, path] = line.match(/^\d+ blob ([a-f0-9]+)\t(.+)$/) || [];
    if (!path) throw new Error(`Unexpected tree entry: ${line}`);
    const bytes = readFileSync(resolve(root, 'upstream', version, path));
    const actual = createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
    if (actual !== hash) throw new Error(`Upstream mismatch: ${version}/${path}`);
    count++;
  }
  console.log(`${version}: verified ${count} files against ${source.commit}`);
}
