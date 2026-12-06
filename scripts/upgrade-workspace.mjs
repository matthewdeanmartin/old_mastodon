// Moves a workspace-based version (v4.7, v5) to a newer Mastodon tag.
//   node scripts/upgrade-workspace.mjs v5 v5.0.0 [../REFERENCE/mastodon]
// - Replaces upstream/<version> with the new tag's files (same paths as before).
// - Copies every unpatched frontend file from the new tag into apps/<version>.
// - Re-applies our patches (ops/frontend-patches.json) with a three-way merge:
//   old upstream -> our patched copy, onto the new upstream. Conflicts are left
//   with conflict markers and listed; nothing is silently dropped.
// - Copies the new package.json, yarn.lock, .yarnrc.yml and streaming/package.json.
// Afterwards: reinstall (npm run install:<version>), resolve conflicts, build, test.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';

const [version, tag, referenceArg] = process.argv.slice(2);
if (!version || !tag) throw new Error('Usage: node scripts/upgrade-workspace.mjs <version> <tag> [reference checkout]');
const root = resolve('.');
const reference = resolve(referenceArg || '../REFERENCE/mastodon');
const sources = JSON.parse(readFileSync('sources.json', 'utf8'));
const source = sources.versions[version];
if (!source?.paths) throw new Error(`${version} is not a workspace version with explicit paths`);
const patches = JSON.parse(readFileSync('ops/frontend-patches.json', 'utf8'))[version] || {};
const commit = execFileSync('git', ['-C', reference, 'rev-parse', `${tag}^{commit}`], { encoding: 'utf8' }).trim();

const walk = dir => readdirSync(dir).flatMap(name => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? walk(path) : [path];
});
const extract = (ref, destination, paths) => {
  mkdirSync(destination, { recursive: true });
  const present = paths.filter(path => {
    try { execFileSync('git', ['-C', reference, 'cat-file', '-e', `${ref}:${path}`], { stdio: 'ignore' }); return true; } catch { return false; }
  });
  const archive = execFileSync('git', ['-C', reference, '-c', 'core.autocrlf=false', 'archive', ref, '--', ...present], { maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-xf', '-'], { input: archive, cwd: destination });
  return paths.filter(path => !present.includes(path));
};

// 1. New upstream snapshot.
const staging = mkdtempSync(join(tmpdir(), `old-mastodon-${version}-`));
const missing = extract(commit, staging, source.paths);
if (missing.length) console.log(`Not in ${tag} (dropped from the snapshot): ${missing.join(', ')}`);
const oldUpstream = resolve('upstream', version);
const oldFrontend = join(oldUpstream, 'app/javascript');
const newFrontend = join(staging, 'app/javascript');
const working = resolve('apps', version, 'app/javascript');

// 2. Frontend files: copy unpatched, merge patched.
const rel = (base, file) => relative(base, file).replaceAll('\\', '/');
const newFiles = new Set(walk(newFrontend).map(file => rel(newFrontend, file)));
const conflicts = [], removedPatched = [];
for (const file of newFiles) {
  const target = join(working, file);
  mkdirSync(dirname(target), { recursive: true });
  const patchKey = `mastodon/${file.replace(/^mastodon\//, '')}`;
  if (!(file in patches) && !(patchKey in patches)) { cpSync(join(newFrontend, file), target); continue; }
  const base = join(oldFrontend, file);
  if (!existsSync(base) || !existsSync(target)) { cpSync(join(newFrontend, file), target); conflicts.push(`${file} (no old copy to merge; reapply the patch by hand)`); continue; }
  const merged = join(staging, '.merge');
  cpSync(target, merged);
  try {
    execFileSync('git', ['merge-file', '-L', 'ours (patched)', '-L', 'old upstream', '-L', `upstream ${tag}`, merged, base, join(newFrontend, file)], { stdio: 'pipe' });
  } catch { conflicts.push(file); }
  cpSync(merged, target);
}
for (const file of walk(working).map(file => rel(working, file))) {
  if (newFiles.has(file)) continue;
  if (file in patches) removedPatched.push(file);
  rmSync(join(working, file));
}

// 3. Workspace files and the snapshot itself.
for (const file of ['package.json', 'yarn.lock', '.yarnrc.yml', 'streaming/package.json']) {
  if (existsSync(join(staging, file))) cpSync(join(staging, file), resolve('apps', version, file));
}
rmSync(oldUpstream, { recursive: true, force: true });
cpSync(staging, oldUpstream, { recursive: true });
rmSync(join(oldUpstream, '.merge'), { force: true });
const { paths, ...record } = { ...source, tag, commit };
writeFileSync(join(oldUpstream, 'SOURCE.json'), JSON.stringify({ ...record, paths }, null, 2) + '\n');
sources.versions[version] = { ...source, tag, commit };
writeFileSync('sources.json', JSON.stringify(sources, null, 2) + '\n');
rmSync(staging, { recursive: true, force: true });

console.log(`${version}: now ${tag} (${commit})`);
console.log(`Patched files merged: ${Object.keys(patches).length - conflicts.length - removedPatched.length}`);
if (conflicts.length) console.log(`Conflicts to resolve:\n  ${conflicts.join('\n  ')}`);
if (removedPatched.length) console.log(`Patched files removed upstream (patch no longer applies):\n  ${removedPatched.join('\n  ')}`);
console.log(`Next: npm run install:${version}, resolve conflicts, update ops/frontend-patches.json, build and test.`);
