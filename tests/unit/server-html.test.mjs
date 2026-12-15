import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, loadVersion, VERSIONS, isWorkspace } from './helpers/contract.mjs';

installDom();
const { sanitizeHtml, sanitizeServerData } = await import('../../apps/adapter-safety/server-data.mjs');

// A response can go through the adapter more than once. Check the serialized
// form too, since the clients parse it again before displaying it.
function clean(input) {
  const output = sanitizeHtml(input);
  assert.equal(sanitizeHtml(output), output, 'a second pass must not change the HTML');
  return output;
}

test('ordinary text, paragraphs, line breaks, emoji and languages survive', () => {
  for (const html of [
    '', 'hello', '  two spaces  ', '🦈 :wave: — café', '# Heading **literal Markdown**',
    '<p>Hello<br>world!</p><p lang="ja">こんにちは</p>',
    '<p lang="ar">مرحبا <span lang="en" translate="no">Old Mastodon</span></p>',
    '<p class="quote-inline">Quoted post</p>',
  ]) assert.equal(clean(html), html);
});

test('ordinary rich text keeps its structure and whitespace', () => {
  for (const html of [
    '<p><strong>Bold</strong> <em>italic</em> <u>underlined</u> <del>deleted</del></p>',
    '<blockquote><p><b>Hi</b> <i>there</i> <s>old</s></p></blockquote>',
    '<pre><code>first\n  second\n</code></pre>',
    '<ul><li>One</li><li>Two</li></ul>',
    '<ol start="4" reversed=""><li value="4">Four</li><li>Three</li></ol>',
    '<ruby>日<rp>(</rp><rt>にち</rt><rp>)</rp></ruby>',
  ]) assert.equal(clean(html), html);
});

test('escaped examples, literal entities and query strings are encoded once', () => {
  const code = '<pre><code>&lt;h1&gt;A &amp; B&lt;/h1&gt; &amp;lt; &amp;amp;</code></pre>';
  assert.equal(clean(code), code);
  assert.equal(clean('tea & coffee'), 'tea &amp; coffee');
  assert.equal(clean('<h2>&lt;b&gt; &amp; &#x1F988;</h2>'), '<p><strong>&lt;b&gt; &amp; 🦈</strong></p>');
  const link = '<a href="https://example.org/?a=1&amp;b=2" rel="nofollow noopener" target="_blank">A &amp; B</a>';
  assert.equal(clean(link), link);
});

test('headings retain inline formatting and language, without raw heading markup', () => {
  for (let level = 1; level <= 6; level++) {
    const html = `<h${level} lang="fr" id="title">Un <em>titre</em></h${level}><p>Texte</p>`;
    assert.equal(clean(html), '<p><strong lang="fr">Un <em>titre</em></strong></p><p>Texte</p>');
  }
});

test('unsupported wrappers keep readable text and table boundaries', () => {
  assert.equal(clean('<div>A <mark>highlight</mark></div><div><small>B</small></div>'), 'A highlight<br>B');
  assert.equal(clean('<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td><b>2</b></td></tr></tbody></table>'),
    'A B<br>1 <b>2</b>');
});

test('only Mastodon classes and tag-specific attributes survive', () => {
  const html = '<p class="custom h-card p-name u-url e-content dt-start" id="x" style="color:red" data-id="1" title="x">'
    + '<span class="mention hashtag invisible ellipsis bad" translate="yes" start="2">ok</span>'
    + '<em class="mention" translate="no" lang="es">hola</em></p>';
  assert.equal(clean(html), '<p class="h-card p-name u-url e-content dt-start">'
    + '<span class="mention hashtag invisible ellipsis">ok</span><em lang="es">hola</em></p>');
});

test('links follow the backend protocol list and get safe new-tab attributes', () => {
  for (const scheme of ['http', 'HTTPS', 'dat', 'dweb', 'ipfs', 'ipns', 'ssb', 'gopher', 'xmpp', 'magnet', 'gemini']) {
    const url = scheme + '://example.org/post';
    assert.equal(clean(`<a href="${url}" target="_self" rel="opener">post</a>`),
      `<a href="${url}" rel="nofollow noopener" target="_blank">post</a>`);
  }
  for (const href of ['', '/relative', '//example.org', '#fragment', 'mailto:user@example.org', 'javascript:void(0)', 'data:text/plain,x']) {
    assert.equal(clean(`<a href="${href}"><strong>A &amp; B</strong></a>`), 'A &amp; B');
  }
});

test('normalization never promotes active content or inline images into the result', () => {
  const html = '<h1 onclick="bad()">Title<script>bad()</script></h1>'
    + '<div><img src="https://example.org/image"><style>bad</style><iframe>bad</iframe>'
    + '<a href="javascript:void(0)">&lt;script&gt;</a></div>';
  assert.equal(clean(html), '<p><strong>Title</strong></p>&lt;script&gt;');
});

test('nested posts, bios and profile links are normalized without touching plain fields', () => {
  const response = {
    content: '<h2>Top</h2>', spoiler_text: 'A & B', reblog: { content: '<div>Nested</div>' },
    account: { note: '<p>Hi</p>', fields: [{ name: 'Site', value: '<a rel="me" href="https://example.org/">Site</a>' }] },
  };
  sanitizeServerData(response);
  assert.equal(response.content, '<p><strong>Top</strong></p>');
  assert.equal(response.reblog.content, 'Nested');
  assert.equal(response.spoiler_text, 'A & B');
  assert.equal(response.account.note, '<p>Hi</p>');
  assert.match(response.account.fields[0].value, /rel="me nofollow noopener"/);
});

for (const version of VERSIONS.filter(isWorkspace)) {
  test(`${version} renders ordinary and streamed posts without losing or double-encoding text`, async () => {
    const { withServerDefaults } = await import(`../../apps/${version}/server-defaults.js`);
    const { render } = await loadVersion(version, `
      import { htmlStringToComponents } from './app/javascript/mastodon/utils/html';
      import { renderToStaticMarkup } from 'react-dom/server';
      export const render = html => renderToStaticMarkup(htmlStringToComponents(html));
    `);
    const post = { content: '<h2>A &amp; B</h2><p>Hi <em>there</em> &lt;code&gt;</p>' };
    const message = withServerDefaults({ event: 'update', payload: JSON.stringify(post) });
    const expected = '<p><strong>A &amp; B</strong></p><p>Hi <em>there</em> &lt;code&gt;</p>';
    assert.equal(render(withServerDefaults(post).content), expected);
    assert.equal(render(JSON.parse(message.payload).content), expected);
  });
}
