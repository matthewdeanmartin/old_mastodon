// Gate 2 (spec/hosting_automated_test_ideas.md): each version has its own copy
// of the sign-in adapter (apps/<version>/session.js). A security fix applied to
// some copies and not others is easy to miss, so the security-relevant code must
// be identical everywhere once the version name is normalized.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const versions = ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];
const source = version => readFileSync(`apps/${version}/session.js`, 'utf8')
  .replaceAll(`old-mastodon:${version}:`, 'old-mastodon:VERSION:')
  .replaceAll(`Old Mastodon ${version}`, 'Old Mastodon VERSION');

// A top-level function, from its declaration to the closing brace at column 0.
function fn(text, name) {
  const start = text.search(new RegExp(`^export (async )?function ${name}\\(`, 'm'));
  if (start < 0) return null;
  const end = text.indexOf('\n}\n', start);
  return text.slice(start, end < 0 ? undefined : end + 2);
}

// Guest browsing (?server=, ?sign_in) exists only from Mastodon 4.0 on, and v0;
// v1–v3 never had a signed-out mode. Remove those lines before comparing.
const withoutGuestMode = text => text
  .replace(/  \/\/ \?server=example\.social[^\n]*\n  if \(query\.has\('server'\) \|\| query\.has\('sign_in'\)\) \{\n[\s\S]*?\n  \}\n/, '')
  .replace("  if (session?.guest) return session;\n", '');

const sources = Object.fromEntries(versions.map(version => [version, source(version)]));

for (const name of ['instanceOrigin', 'json', 'signIn']) {
  test(`session.js ${name}() is identical in every version`, () => {
    const reference = fn(sources['v4.7'], name);
    assert.ok(reference, `v4.7 has ${name}()`);
    for (const version of versions) assert.equal(fn(sources[version], name), reference, `${version} ${name}() differs from v4.7`);
  });
}

test('session.js restore() (sign-in callback, hosted mode) is identical in every version', () => {
  const reference = withoutGuestMode(fn(sources['v4.7'], 'restore'));
  for (const version of versions) {
    assert.equal(withoutGuestMode(fn(sources[version], 'restore')), reference, `${version} restore() differs from v4.7`);
  }
});

test('session.js startGuest() is identical where guest browsing exists', () => {
  const reference = fn(sources['v4.7'], 'startGuest');
  for (const version of ['v0', 'v4', 'v4.3', 'v4.7', 'v5']) assert.equal(fn(sources[version], 'startGuest'), reference, version);
});

test('sign-out clears the tab session, the pending sign-in, the hosted sign-in and push notifications', () => {
  for (const version of versions) {
    const logout = fn(sources[version], 'logout');
    for (const step of ['hostedSession.signOut()', 'disablePush(', 'sessionStorage.removeItem(sessionKey)', 'sessionStorage.removeItem(pendingKey)']) {
      assert.ok(logout?.includes(step), `${version} logout() is missing ${step}`);
    }
  }
});

test('the tab session keys name their version', () => {
  for (const version of versions) {
    const text = readFileSync(`apps/${version}/session.js`, 'utf8');
    assert.ok(text.includes(`const sessionKey = 'old-mastodon:${version}:session';`), version);
    assert.ok(text.includes(`const pendingKey = 'old-mastodon:${version}:oauth';`), version);
  }
});
