// Gate 2 (spec/hosting_automated_test_ideas.md): each version has its own copy
// of the sign-in adapter (apps/<version>/session.js), around the one site-wide
// sign-in (apps/adapter-auth/signin.mjs). A security fix applied to some copies
// and not others is easy to miss, so the copies must be identical apart from the
// version name, guest browsing (v0, v4+) and how sign-out leaves the page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const versions = ['v0', 'v1', 'v2', 'v3', 'v4', 'v4.3', 'v4.7', 'v5'];
const guest = ['v0', 'v4', 'v4.3', 'v4.7', 'v5'];
const source = version => readFileSync(`apps/${version}/session.js`, 'utf8').replaceAll(`old-mastodon:${version}:`, 'old-mastodon:VERSION:');

// A top-level function, from its declaration to the closing brace at column 0.
function fn(text, name) {
  const start = text.search(new RegExp(`^export (async )?function ${name}\\(`, 'm'));
  if (start < 0) return null;
  const end = text.indexOf('\n}\n', start);
  return text.slice(start, end < 0 ? undefined : end + 2);
}
// restore() without the guest-mode lines, which only some versions have.
const withoutGuestMode = text => text
  .replace(/  \/\/ \?server=example\.social[\s\S]*?\n  \}\n/, '')
  .replace(/  \/\/ \?sign_in shows the sign-in screen \(to sign in to another server\)\.\n[\s\S]*?\n  \}\n/, '')
  .replace(/  if \(session\?\.guest\) \{[\s\S]*?\n  \}\n/, '');
// logout() without its last step (leaving the page differs by version).
const withoutPageChange = text => text.replace(/\n(  \/\/ The sign-out dialog[\s\S]*|  location\.assign\(location\.pathname\);\n)\}\n?$/, '\n}');

const sources = Object.fromEntries(versions.map(version => [version, source(version)]));

test('the imports and stored-key names are identical in every version', () => {
  const head = text => text.slice(0, text.indexOf('export function instanceOrigin'));
  for (const version of versions) assert.equal(head(sources[version]), head(sources['v4.7']), version);
});

for (const name of ['instanceOrigin', 'json', 'signIn']) {
  test(`session.js ${name}() is identical in every version`, () => {
    const reference = fn(sources['v4.7'], name);
    assert.ok(reference, `v4.7 has ${name}()`);
    for (const version of versions) assert.equal(fn(sources[version], name), reference, `${version} ${name}() differs from v4.7`);
  });
}

test('session.js restore() (sign-in callback, shared sign-in, hosted mode) is identical in every version', () => {
  const reference = withoutGuestMode(fn(sources['v4.7'], 'restore'));
  for (const version of versions) assert.equal(withoutGuestMode(fn(sources[version], 'restore')), reference, `${version} restore() differs from v4.7`);
});

test('session.js logout() is identical in every version, apart from leaving the page', () => {
  const reference = withoutPageChange(fn(sources['v4.7'], 'logout'));
  for (const version of versions) assert.equal(withoutPageChange(fn(sources[version], 'logout')), reference, `${version} logout() differs from v4.7`);
});

test('guest browsing exists exactly where Mastodon had a signed-out mode', () => {
  for (const version of versions) assert.equal(!!fn(sources[version], 'startGuest'), guest.includes(version), version);
  const reference = fn(sources['v4.7'], 'startGuest');
  for (const version of guest) assert.equal(fn(sources[version], 'startGuest'), reference, version);
});

test('sign-out revokes the token, clears every version\'s sign-in, push notifications and hosted auto sign-in', () => {
  for (const version of versions) {
    const logout = fn(sources[version], 'logout');
    for (const step of ['hostedSession.signOut()', 'disablePush(', '/oauth/revoke', 'clearSharedSignIn(session)', 'broadcastSignOut(session)', 'sessionStorage.removeItem(PENDING_KEY)']) {
      assert.ok(logout?.includes(step), `${version} logout() is missing ${step}`);
    }
  }
});

test('each version keeps its copy of the sign-in under its own name', () => {
  for (const version of versions) {
    assert.ok(readFileSync(`apps/${version}/session.js`, 'utf8').includes(`const sessionKey = 'old-mastodon:${version}:session';`), version);
  }
});
