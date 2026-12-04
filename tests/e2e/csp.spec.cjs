const { test, expect } = require('@playwright/test');
const { versions } = require('../../sources.json');

test('every published page puts its CSP before page assets @smoke', async ({ request }) => {
  for (const directory of ['', 'settings/', 'signed-in/', ...Object.keys(versions).map(version => version + '/')]) {
    const response = await request.get(directory || './');
    expect(response.ok(), directory).toBeTruthy();
    const html = await response.text();
    const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/g);
    expect(policy, directory).toHaveLength(1);
    expect(html.indexOf(policy[0]), directory).toBeLessThan(html.search(/<(script|link)\b/i));
  }
});

test('client CSP allows federated API requests and blocks inline and remote scripts @smoke', async ({ page }) => {
  const origin = 'https://csp-mastodon.example';
  await page.route(origin + '/api/v1/instance', route => route.fulfill({
    headers: { 'access-control-allow-origin': '*' },
    json: { title: 'CSP test instance' },
  }));
  await page.goto('v5/');
  await expect(page.getByLabel('Your Mastodon server')).toBeVisible();

  const result = await page.evaluate(async (origin) => {
    const violations = [];
    const scriptsBlocked = new Promise(resolve => {
      document.addEventListener('securitypolicyviolation', event => {
        if (event.effectiveDirective !== 'script-src-elem') return;
        violations.push(event.blockedURI);
        if (violations.length === 2) resolve(violations);
      });
    });
    const inline = document.createElement('script');
    inline.textContent = 'void 0';
    document.head.append(inline);
    const remote = document.createElement('script');
    remote.src = origin + '/script.js';
    document.head.append(remote);
    const instance = await fetch(origin + '/api/v1/instance').then(response => response.json());
    return { title: instance.title, violations: await scriptsBlocked };
  }, origin);

  expect(result.title).toBe('CSP test instance');
  expect(result.violations).toEqual(expect.arrayContaining(['inline', origin + '/script.js']));
});
