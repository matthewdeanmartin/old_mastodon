import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { once } from 'node:events';

// Opens the OS browser to a loopback-only fake instance. Exercise the real
// browser handoff and PKCE exchange without needing an account or network.
export async function checkDesktopLogin(page, callbackURL) {
  let registered, authorization, exchanged;
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', 'authorization,content-type');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const form = new URLSearchParams(Buffer.concat(chunks).toString());
    let result = {};
    if (url.pathname === '/api/v1/apps') {
      registered = form;
      result = { client_id: 'desktop-test', client_secret: 'fixture' };
    } else if (url.pathname === '/oauth/authorize') {
      authorization = url.searchParams;
      if (authorization.get('redirect_uri') !== callbackURL) { res.writeHead(400).end(); return; }
      const back = new URL(callbackURL);
      back.searchParams.set('state', authorization.get('state'));
      back.searchParams.set('code', 'local-test-code');
      res.writeHead(302, { Location: back.href }).end();
      return;
    } else if (url.pathname === '/oauth/token') {
      exchanged = form;
      result = { access_token: 'fixture-token', scope: 'read write follow' };
    } else if (url.pathname === '/api/v1/accounts/verify_credentials') {
      result = { id: '1', username: 'fixture', acct: 'fixture' };
    } else {
      result = [];
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(result));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    await page.goto('https://tauri.localhost/old_mastodon/v0/');
    await page.getByLabel('Your Mastodon server').fill('http://127.0.0.1:' + server.address().port);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await page.waitForFunction(() => JSON.parse(sessionStorage.getItem('old-mastodon:v0:session'))?.token === 'fixture-token', null, {timeout: 30000});
    assert.equal(registered.get('redirect_uris'), callbackURL);
    assert.equal(exchanged.get('redirect_uri'), callbackURL);
    assert.equal(exchanged.get('code'), 'local-test-code');
    assert.equal(authorization.get('code_challenge_method'), 'S256');
    assert.equal(createHash('sha256').update(exchanged.get('code_verifier')).digest('base64url'), authorization.get('code_challenge'));
    console.log('System-browser OAuth, loopback return and PKCE exchange passed.');
  } finally {
    server.close();
    server.closeAllConnections();
  }
}
