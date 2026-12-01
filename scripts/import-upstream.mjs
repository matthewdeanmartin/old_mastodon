import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const reference = resolve(process.argv[2] || resolve(root, '../REFERENCE/mastodon'));
const manifest = JSON.parse(readFileSync(resolve(root, 'sources.json'), 'utf8'));
const paths = ['app/javascript', 'config/webpack', 'package.json', 'yarn.lock', 'LICENSE'];
for (const [version, source] of Object.entries(manifest.versions)) {
  const actual = execFileSync('git', ['-C', reference, 'rev-parse', `${source.tag}^{commit}`], { encoding: 'utf8' }).trim();
  if (actual !== source.commit) throw new Error(`Source mismatch for ${version}`);
  const destination = resolve(root, 'upstream', version);
  if (existsSync(destination)) throw new Error(`Refusing to overwrite ${destination}`);
  const archive = execFileSync('git', ['-C', reference, 'archive', source.commit, '--', ...paths], { maxBuffer: 128 * 1024 * 1024 });
  mkdirSync(destination, { recursive: true });
  execFileSync('tar', ['-xf', '-'], { input: archive, cwd: destination });
  writeFileSync(resolve(destination, 'SOURCE.json'), JSON.stringify(source, null, 2) + '\n', 'utf8');
  console.log(`${version}: imported ${source.tag} (${actual})`);
}
