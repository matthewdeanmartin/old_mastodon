// Contract smoke, group 4: the build tooling on the current Node, and the
// shape of the built site. Catches a Node upgrade that breaks the build scripts,
// and a build that references files it didn't produce or paths outside the
// site (which GitHub Pages and self-hosted copies can't serve).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix } from 'node:path';
import { root } from './helpers/contract.mjs';

const scripts = readdirSync(join(root, 'scripts')).filter(name => name.endsWith('.mjs'));

test('every build script is valid JavaScript for this Node', () => {
  for (const name of scripts) execFileSync(process.execPath, ['--check', join(root, 'scripts', name)], { stdio: 'pipe' });
});

// These are libraries (no work at import time); the rest run when loaded.
const libraries = {
  'modern-compat.mjs': ['modernCompat'], 'locales.mjs': ['buildLocales', 'frontendRoot'],
  'build-v0.mjs': ['buildV0'], 'build-v5.mjs': ['buildVite', 'buildV5'],
};
test('build library modules load on this Node and export what the build uses', async () => {
  for (const [name, exported] of Object.entries(libraries)) {
    const module = await import(`../../scripts/${name}`);
    for (const key of exported) assert.equal(typeof module[key], 'function', `${name} exports ${key}()`);
  }
});

// --- The built site (dist/), when it has been built ---

const dist = join(root, 'dist');
const versions = Object.keys(JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8')).versions);
const built = existsSync(join(dist, 'index.html'));

// Files a page loads: scripts, stylesheets, preloads, icons and images.
function loadedFiles(html) {
  const files = [];
  for (const [, tag, attributes] of html.matchAll(/<(script|link|img)\b([^>]*)>/gi)) {
    const value = attributes.match(/\b(?:src|href)=["']([^"']+)["']/i)?.[1];
    if (!value) continue;
    if (tag.toLowerCase() === 'link' && !/\brel=["'](stylesheet|modulepreload|preload|icon|manifest)/i.test(attributes)) continue;
    files.push(value);
  }
  return files;
}
function checkPage(page, pagePath) {
  const html = readFileSync(join(dist, page), 'utf8');
  const files = loadedFiles(html);
  assert.ok(files.length > 0, `${page} loads something`);
  for (const file of files) {
    assert.ok(!/^[a-z]+:\/\//i.test(file) && !file.startsWith('//'), `${page} loads ${file} from another site`);
    const path = file.startsWith('/') ? file : posix.join(posix.dirname(pagePath), file);
    assert.ok(path.startsWith('/old_mastodon/'), `${page} loads ${file}, outside /old_mastodon/`);
    assert.ok(existsSync(join(dist, path.slice('/old_mastodon/'.length).split(/[?#]/)[0])), `${page} loads ${file}, which the build didn't produce`);
  }
}

test('the landing page loads only files the build produced, and has every version', { skip: !built && 'dist/ not built' }, () => {
  checkPage('index.html', '/old_mastodon/index.html');
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  for (const version of versions) {
    assert.ok(html.includes(`href="./${version}/"`), `landing links ${version}`);
    assert.ok(existsSync(join(dist, 'previews', `${version}.jpg`)), `preview for ${version}`);
  }
  assert.ok(existsSync(join(dist, 'elephant.svg')));
});

for (const version of versions) {
  test(`${version}'s page loads only files the build produced`, { skip: !built && 'dist/ not built' }, () => {
    checkPage(`${version}/index.html`, `/old_mastodon/${version}/index.html`);
  });
}

// Retired versions (sources.json "retired") forward to the version kept from
// their release family, so bookmarks and installed apps keep working.
const retired = JSON.parse(readFileSync(join(root, 'sources.json'), 'utf8')).retired;
for (const [version, replacement] of Object.entries(retired)) {
  test(`retired ${version} forwards to ${replacement}`, { skip: !built && 'dist/ not built' }, () => {
    assert.ok(!versions.includes(version), `${version} is both retired and built`);
    assert.ok(versions.includes(replacement), `${replacement} is a built version`);
    checkPage(`${version}/index.html`, `/old_mastodon/${version}/index.html`);
    const html = readFileSync(join(dist, version, 'index.html'), 'utf8');
    assert.match(html, new RegExp(`<link rel="canonical" href="\.\./${replacement.replace('.', '\.')}/">`));
    assert.match(html, new RegExp(`url=\.\./${replacement.replace('.', '\.')}/`), 'forwards without JavaScript');
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.match(html, /Content-Security-Policy/);
  });
}
