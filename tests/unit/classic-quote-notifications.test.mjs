import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, loadVersion } from './helpers/contract.mjs';

installDom();
for (const version of ['v3', 'v4']) {
  test(version + ' renders both quote notifications in its own translated row', async () => {
    sessionStorage.setItem(`old-mastodon:${version}:session`, JSON.stringify({ origin: 'https://example.social' }));
    const app = await loadVersion(version, `
      import React from 'react';
      import { renderToStaticMarkup } from 'react-dom/server';
      import { IntlProvider } from 'react-intl';
      import { Provider } from 'react-redux';
      import { MemoryRouter } from 'react-router-dom';
      import { fromJS } from 'immutable';
      import Notification from 'mastodon/features/notifications/components/notification';
      import de from '../adapter-i18n/messages/de.json';
      export { SUPPORTED_NOTIFICATION_TYPES as supported } from './compatibility';
      export function render(type, fields = {}) {
        const state = fromJS({ statuses: {}, filters: ${version === 'v3' ? '[]' : '{}'}, picture_in_picture: {} });
        const store = { getState: () => state, subscribe: () => () => {}, dispatch: () => {} };
        const notification = fromJS({ id: '123', type, ...fields, status: 'post', created_at: '2026-12-01', account: { id: 'a', acct: 'alex', display_name_html: 'Alex' } });
        return renderToStaticMarkup(<Provider store={store}><MemoryRouter>
          <IntlProvider locale='en' messages={de}><Notification notification={notification} /></IntlProvider>
        </MemoryRouter></Provider>);
      }
    `);
    for (const [type, fields, expected] of [
      ['annual_report', { annual_report: { year: 2025 } }, '2025'],
      ['moderation_warning', { moderation_warning: { id: '15', text: 'Moderator explanation' } }, '/disputes/strikes/15'],
      ['severed_relationships', { event: { type: 'domain_block', target_name: 'remote.example' } }, 'remote.example'],
    ]) {
      assert.ok(app.supported.includes(type));
      assert.ok(app.render(type, fields).includes(expected), type);
    }
    for (const type of ['quote', 'quoted_update']) {
      assert.ok(app.supported.includes(type));
      const wrapper = document.createElement('div');
      wrapper.innerHTML = app.render(type);
      const row = wrapper.querySelector('.notification-update');
      assert.ok(row);
      assert.equal(row.querySelector('.notification__message a').textContent, 'Alex');
      const message = row.querySelector('.notification__message').textContent;
      assert.match(message, /zitiert/i);
      assert.ok(row.getAttribute('aria-label').includes(message.replace('Alex', 'alex')));
      assert.ok(row.querySelector(type === 'quote' ? '.fa-quote-right' : '.fa-pencil'));
    }
  });
}
