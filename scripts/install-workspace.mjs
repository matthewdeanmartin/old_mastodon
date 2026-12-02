// Installs a workspace version's dependencies with the Yarn release its own
// package.json names (packageManager), from Mastodon's frozen lockfile, with
// install scripts off.  npm run install:v5  ->  node scripts/install-workspace.mjs v5
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const version = process.argv[2];
const cwd = `apps/${version}`;
const manager = JSON.parse(readFileSync(`${cwd}/package.json`, 'utf8')).packageManager || '';
const yarn = manager.match(/^yarn@(\d+\.\d+\.\d+)/)?.[1];
if (!yarn) throw new Error(`${cwd}/package.json does not name a Yarn release (packageManager)`);
// Run npm's npx with this Node directly (no shell): next to npm-cli.js when
// started by `npm run`, else the copy bundled with Node.
const npxCli = [process.env.npm_execpath && join(dirname(process.env.npm_execpath), 'npx-cli.js'),
  join(dirname(process.execPath), 'node_modules/npm/bin/npx-cli.js'),
  join(dirname(process.execPath), '../lib/node_modules/npm/bin/npx-cli.js')].find(path => path && existsSync(path));
if (!npxCli) throw new Error("Could not find npm's npx-cli.js");
execFileSync(process.execPath, [npxCli, '--yes', `@yarnpkg/cli-dist@${yarn}`, 'install', '--immutable', '--mode=skip-build'],
  { cwd, stdio: 'inherit', env: { ...process.env, YARN_ENABLE_TELEMETRY: '0' } });
