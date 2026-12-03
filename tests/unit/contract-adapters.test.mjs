// Contract smoke, group 3: the small adapters every version relies on, run on
// the current Node and packages (DOMPurify, intl-messageformat). Catches a
// dependency update that quietly changes sanitizing, translations, response
// defaults or where settings are stored.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSIONS, isWorkspace, installDom, loadVersion, sampleStatus } from './helpers/contract.mjs';

installDom();
const { sanitizeServerData, sanitizeHtml, safeUrl } = await import('../../apps/adapter-safety/server-data.mjs');
const { t, setAdapterLocale, adapterEnglish } = await import('../../apps/adapter-i18n/intl.mjs');

// --- The shared sanitizer (apps/adapter-safety/server-data.mjs) ---

test('ordinary Mastodon post HTML survives sanitizing', () => {
  const html = '<p>Hi <span class="h-card" translate="no"><a href="https://example.social/@bob" class="u-url mention">@<span>bob</span></a></span> '
    + 'see <a href="https://example.social/tags/cats" class="mention hashtag" rel="tag">#<span>cats</span></a><br />and '
    + '<a href="https://example.org/a-long-path" rel="nofollow noopener" translate="no"><span class="invisible">https://</span><span class="ellipsis">example.org/a-lo</span><span class="invisible">ng-path</span></a></p>';
  const clean = sanitizeHtml(html);
  for (const kept of ['class="u-url mention"', 'href="https://example.social/@bob"', 'class="mention hashtag"', 'rel="tag"', '<br>', 'class="invisible"', 'class="ellipsis"']) {
    assert.ok(clean.includes(kept), `kept ${kept}: ${clean}`);
  }
});

test('script, event handlers and script links are removed', () => {
  const clean = sanitizeHtml('<p>x<script>alert(1)</script><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">a</a><svg><animate onbegin="alert(1)"/></svg><form action="javascript:alert(1)"><button>b</button></form><style>*{}</style></p>');
  assert.doesNotMatch(clean, /script|onerror|onbegin|javascript:|<form|<style/i, clean);
});

test('only http(s) addresses are kept; anything else becomes an inert URL', () => {
  assert.equal(safeUrl('https://example.social/@alice'), 'https://example.social/@alice');
  assert.equal(safeUrl('http://127.0.0.1:3000/a.png'), 'http://127.0.0.1:3000/a.png');
  for (const bad of ['javascript:alert(1)', ' JaVaScRiPt:alert(1)', 'data:text/html,x', 'x" onerror="alert(1)', '/relative']) assert.equal(safeUrl(bad), 'about:invalid', bad);
  assert.equal(safeUrl(null), null);
});

test('a whole response is sanitized in place, including nested posts and profile fields', () => {
  const status = sampleStatus();
  status.reblog = sampleStatus('2002');
  status.card = { url: 'javascript:alert(1)', html: '<iframe src="https://www.youtube.com/embed/x"></iframe><script>alert(1)</script>', image: 'https://example.social/c.png' };
  const [clean] = sanitizeServerData([status]);
  assert.doesNotMatch(clean.content, /onerror/);
  assert.doesNotMatch(clean.reblog.content, /onerror/);
  assert.doesNotMatch(clean.account.note, /<script/);
  assert.doesNotMatch(clean.account.fields[0].value, /javascript:/);
  assert.equal(clean.card.url, 'about:invalid');
  assert.equal(clean.card.html, '<iframe src="https://www.youtube.com/embed/x"></iframe>');
  assert.equal(clean.card.image, 'https://example.social/c.png');
  assert.equal(clean.account.url, 'https://example.social/@alice');
});

// --- Response defaults (v4.3+) and normalizing (v1–v4) ---

for (const version of VERSIONS.filter(isWorkspace)) {
  test(`${version} fills in fields newer servers always send, also in streamed posts`, async () => {
    const { withServerDefaults } = await import(`../../apps/${version}/server-defaults.js`);
    const status = sampleStatus();
    status.card = { url: 'https://example.org/', provider_name: 'Example', title: 'x' };
    const [filled] = withServerDefaults([status]);
    assert.deepEqual(filled.tagged_collections, []);
    assert.deepEqual(filled.card.authors, []);
    if (version !== 'v4.3') assert.equal(filled.quotes_count, 0);
    const event = withServerDefaults({ event: 'update', payload: JSON.stringify(sampleStatus('2003')) });
    const streamed = JSON.parse(event.payload);
    assert.deepEqual(streamed.tagged_collections, []);
    assert.doesNotMatch(streamed.content, /onerror/);
  });
}

for (const version of VERSIONS.filter(version => !isWorkspace(version))) {
  test(`${version} normalizes responses for its original reducers`, async () => {
    const { normalizeResponse } = await loadVersion(version, "export { normalizeResponse } from './api';");
    const status = { ...sampleStatus(), id: 2004, in_reply_to_id: 2001, media_attachments: [{ id: 7, type: 'image', blurhash: 'not a blurhash', url: 'https://example.social/m.png', preview_url: 'https://example.social/m.png' }] };
    const clean = normalizeResponse(status);
    assert.equal(clean.id, '2004', 'IDs become strings');
    assert.equal(clean.in_reply_to_id, '2001');
    assert.equal(clean.media_attachments[0].id, '7');
    // Blurhash previews arrived in 2.8, so v1 never reads them.
    if (version !== 'v1') assert.equal(clean.media_attachments[0].blurhash, null, 'invalid blurhash dropped');
    assert.doesNotMatch(clean.content, /onerror/);
  });
}

// --- Translations (apps/adapter-i18n) ---

test('adapter labels format plurals in English and in a translation', () => {
  setAdapterLocale('en', adapterEnglish);
  assert.match(t('old_mastodon.rate_limited', { seconds: 1 }), /1 second\b/);
  assert.match(t('old_mastodon.rate_limited', { seconds: 5 }), /5 seconds/);
  const german = JSON.parse(readFileSync('apps/adapter-i18n/messages/de.json', 'utf8'));
  setAdapterLocale('de', german);
  assert.match(t('old_mastodon.rate_limited', { seconds: 1 }), /1 Sekunde\b/);
  assert.match(t('old_mastodon.rate_limited', { seconds: 5 }), /5 Sekunden/);
  setAdapterLocale('en', adapterEnglish);
});

// --- Settings storage ---

for (const version of VERSIONS) {
  test(`${version} keeps settings under the same storage key (changing it would lose people's layouts)`, async () => {
    sessionStorage.setItem(`old-mastodon:${version}:session`, JSON.stringify({ origin: 'https://example.social', token: 't', accountId: '42' }));
    const { settingsKey } = await loadVersion(version, "export { settingsKey } from './settings';");
    assert.equal(settingsKey(), `old-mastodon:${version}:settings:https://example.social:42`);
  });
}
