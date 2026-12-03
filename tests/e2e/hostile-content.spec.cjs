// Gate 1 (spec/hosting_automated_test_ideas.md): content from a hostile or
// compromised server can't run script in Old Mastodon. People can sign in to any
// server, and old interfaces render server data with old sanitizers, so every
// API response is untrusted here. The test rewrites the mock server's responses
// to carry attack payloads in every field that gets displayed, browses each
// version, and checks that nothing ran (window.__pwned stays unset) and that the
// page has no event-handler attributes, script URLs or non-https iframes.
const { test, expect } = require('@playwright/test');
const origin = 'http://127.0.0.1:3199';

const trap = name => `window.__pwned='${name}'`;
// Markup that tries to run script in as many ways as possible.
const hostileHtml = name => `<p>Hostile ${name} <img src="x" onerror="${trap(`${name}-img`)}">`
  + `<script>${trap(`${name}-script`)}</script>`
  + `<a href="javascript:${trap(`${name}-link`)}">link</a> <a href=" JaVaScRiPt:${trap(`${name}-link2`)}">link2</a>`
  + `<svg><animate onbegin="${trap(`${name}-svg`)}" attributeName="x" dur="1s"/></svg>`
  + `<iframe src="javascript:${trap(`${name}-iframe`)}"></iframe>`
  + `<math><mtext><table><mglyph><style><img src=x onerror="${trap(`${name}-mxss`)}"></style></mglyph></table></mtext></math>`
  + `<form action="javascript:${trap(`${name}-form`)}"><button>go</button></form>`
  + `<object data="javascript:${trap(`${name}-object`)}"></object></p>`;
// Text that should be shown as text, never parsed as markup.
const hostileText = name => `<img src=x onerror="${trap(name)}">"><script>${trap(`${name}-s`)}</script> :evil:`;
const scriptUrl = name => `javascript:${trap(name)}`;
const evilEmoji = [{ shortcode: 'evil', url: `x" onerror="${trap('emoji-url')}`, static_url: scriptUrl('emoji-static'), visible_in_picker: false }];

const isAccount = value => 'acct' in value && 'username' in value;
const isStatus = value => 'content' in value && 'visibility' in value && 'account' in value;

function hostileAccount(account) {
  Object.assign(account, {
    display_name: hostileText('display-name'),
    note: hostileHtml('note'),
    url: scriptUrl('account-url'),
    avatar: `x" onerror="${trap('avatar')}`,
    avatar_static: `x" onerror="${trap('avatar-static')}`,
    header: scriptUrl('header'),
    header_static: scriptUrl('header-static'),
    emojis: evilEmoji,
    fields: [{ name: hostileText('field-name'), value: hostileHtml('field-value'), verified_at: null }],
  });
}
function hostileStatus(status, depth) {
  Object.assign(status, {
    content: hostileHtml('content'),
    // Every other post in a response has a content warning (the first never),
    // so both states are rendered.
    spoiler_text: (statusCount++ % 2) ? hostileText('spoiler') : '',
    url: scriptUrl('status-url'),
    emojis: evilEmoji,
    mentions: [{ id: status.account.id, username: 'alice', acct: 'alice', url: scriptUrl('mention-url') }],
    tags: [{ name: 'evil', url: scriptUrl('tag-url') }],
    application: { name: hostileText('application'), website: scriptUrl('application-website') },
    media_attachments: [{
      id: `${status.id}1`, type: 'image', url: scriptUrl('media-url'), preview_url: `x" onerror="${trap('media-preview')}`,
      remote_url: scriptUrl('media-remote'), text_url: scriptUrl('media-text'), description: hostileText('media-description'),
      meta: { original: { width: 10, height: 10, aspect: 1 }, small: { width: 10, height: 10, aspect: 1 } }, blurhash: null,
    }],
    card: {
      url: scriptUrl('card-url'), title: hostileText('card-title'), description: hostileText('card-description'), type: 'video',
      author_name: hostileText('card-author'), author_url: scriptUrl('card-author-url'), provider_name: hostileText('card-provider'),
      provider_url: scriptUrl('card-provider-url'), html: `<iframe src="javascript:${trap('card-iframe')}"></iframe><script>${trap('card-script')}</script><img src=x onerror="${trap('card-img')}">`,
      width: 400, height: 300, image: `x" onerror="${trap('card-image')}`, embed_url: scriptUrl('card-embed'), blurhash: null, authors: [],
    },
    poll: {
      id: `${status.id}2`, expires_at: null, expired: false, multiple: false, votes_count: 1, voters_count: 1, voted: false, own_votes: [],
      options: [{ title: hostileText('poll-option'), votes_count: 1 }, { title: 'fine', votes_count: 0 }], emojis: evilEmoji,
    },
  });
  // Quoted posts (Mastodon 4.4+): a hostile copy of the post itself.
  if (depth === 0 && !status.reblog) {
    const quoted = JSON.parse(JSON.stringify(status));
    status.quote = { state: 'accepted', quoted_status: quoted };
  }
}
let statusCount = 0;
function makeHostile(value, depth = 0) {
  if (Array.isArray(value)) { value.forEach(item => makeHostile(item, depth)); return value; }
  if (!value || typeof value !== 'object') return value;
  for (const child of Object.values(value)) if (child && typeof child === 'object') makeHostile(child, depth + 1);
  if (isAccount(value)) hostileAccount(value);
  if (isStatus(value)) hostileStatus(value, depth);
  return value;
}

const ready = {
  v0: page => page.locator('.dashboard__current-user__username'),
  v1: page => page.locator('.compose-form textarea').last(),
  v2: page => page.locator('.compose-form textarea').last(),
  v3: page => page.locator('.compose-form textarea').last(),
  v4: page => page.locator('.compose-form textarea').last(),
  'v4.3': page => page.locator('.compose-form textarea').last(),
  'v4.7': page => page.locator('.compose-form textarea').last(),
  v5: page => page.getByRole('heading', { name: 'Old Mastodon', exact: true }),
};
const screens = (version, alice, post) => {
  if (version === 'v0') return ['/', '/@alice', `/@alice/${post}`];
  const classic = ['v1', 'v2'].includes(version);
  return [
    version === 'v5' ? '/home' : '/timelines/home',
    '/notifications',
    classic ? `/accounts/${alice}` : '/@alice',
    classic ? `/statuses/${post}` : `/@alice/${post}`,
  ];
};

// Anything in the page that could run script.
const inspect = () => {
  const found = [];
  const unsafeUrl = value => /^(javascript|vbscript|data:text\/html)/i.test(value.replace(/[\s\u0000-\u001f]/g, ''));
  for (const element of document.querySelectorAll('*')) {
    for (const { name, value } of element.attributes) {
      const attribute = name.toLowerCase();
      if (attribute.startsWith('on')) found.push(`${element.tagName.toLowerCase()}[${attribute}]`);
      if (['href', 'src', 'action', 'formaction', 'xlink:href', 'data', 'poster', 'background'].includes(attribute) && unsafeUrl(value)) found.push(`${element.tagName.toLowerCase()}[${attribute}=${value.slice(0, 50)}]`);
      if (attribute === 'srcdoc') found.push(`${element.tagName.toLowerCase()}[srcdoc]`);
    }
    if (element.tagName === 'IFRAME' && !/^https:\/\//.test(element.getAttribute('src') || '')) found.push(`iframe[src=${element.getAttribute('src')}]`);
    // Data blocks (the app's own initial state, type application/json) never run.
    if (element.tagName === 'SCRIPT' && element.type !== 'application/json' && element.textContent.includes('__pwned')) found.push('script with payload');
    if (['OBJECT', 'EMBED'].includes(element.tagName)) found.push(element.tagName.toLowerCase());
  }
  return { pwned: window.__pwned ?? null, found: [...new Set(found)], reached: document.body.textContent.includes('Hostile '), crashed: /could not be rendered|Oh, no!|Something went wrong/i.test(document.body.textContent) };
};

for (const version of Object.keys(ready)) {
  test(`${version} shows hostile server content without running it`, async ({ page, context, request }) => {
    test.setTimeout(120000);
    const alice = await (await request.get(`${origin}/api/v1/accounts/lookup?acct=alice`)).json();
    const post = await (await request.post(`${origin}/api/v1/statuses`, { headers: { Authorization: 'Bearer alice_mock_token' }, form: { status: `@testuser hostile check ${version}` } })).json();
    // Signing in sees an ordinary server; everything after that is hostile.
    let hostile = false;
    await context.route(url => url.origin === origin && url.pathname.startsWith('/api/'), async route => {
      // The page may navigate away mid-request (each screen reloads), which
      // disposes the response; that request no longer matters.
      try {
        const response = await route.fetch();
        if (!hostile || route.request().method() !== 'GET') return await route.fulfill({ response });
        let body = await response.text();
        statusCount = 0;
        try { body = JSON.stringify(makeHostile(JSON.parse(body))); } catch { /* not JSON */ }
        return await route.fulfill({ response, body });
      } catch {
        return route.abort().catch(() => {});
      }
    });
    await page.goto(`${version}/`);
    await page.getByLabel('Your Mastodon server').fill(origin);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.getByRole('button', { name: /testuser/i }).click();
    await expect(ready[version](page)).toBeVisible();
    hostile = true;
    const results = [];
    for (const screen of screens(version, alice.id, post.id)) {
      await page.goto(page.url().split('#')[0] + '#' + screen);
      await page.reload();
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(800); // Let image errors and SVG animations fire.
      // Open content warnings and hover names, so hidden parts render too.
      for (const button of (await page.locator('.status__content__spoiler-link, .status__content__spoiler button').all()).slice(0, 4)) await button.click({ timeout: 1000 }).catch(() => {});
      await page.locator('.display-name, .status__display-name').first().hover({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(500);
      results.push({ screen, ...(await page.evaluate(inspect)) });
    }
    await page.screenshot({ path: test.info().outputPath(`hostile-${version}.png`), fullPage: true });
    for (const { screen, pwned, found } of results) {
      // (reached is checked below)
      expect(pwned, `${version} ${screen}: script ran`).toBeNull();
      expect(found, `${version} ${screen}: unsafe markup`).toEqual([]);
    }
    // The payloads did reach the page (as text), so the test isn't vacuous.
    expect(results.filter(result => result.reached).length, `${version}: hostile content never rendered: ${JSON.stringify(results.map(({ screen, reached, crashed }) => ({ screen, reached, crashed })))}`).toBeGreaterThan(1);
  });
}
