import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { installDom, loadVersion } from './helpers/contract.mjs';

let app;
before(async () => {
  installDom();
  app = await loadVersion('v3', `
    export { fromJS } from 'immutable';
    export { default as MediaItem } from 'mastodon/features/account_gallery/components/media_item';
    export { default as Status } from 'mastodon/components/status';
    export { IntlProvider } from 'react-intl';
    export { createElement } from 'react';
    export { renderToStaticMarkup } from 'react-dom/server';
    export { makeGetStatus } from './frontend/mastodon/selectors';
    export { updateNotifications } from './frontend/mastodon/actions/notifications';
  `);
});

const filter = (action, context, expires_at = null) => ({
  filter: { title: 'Spoilers', context, filter_action: action, expires_at },
});

function store(filtered, reblog) {
  return app.fromJS({
    accounts: { author: { id: 'author' } },
    statuses: {
      original: { id: 'original', account: 'author', search_index: 'score', filtered },
      boost: { id: 'boost', account: 'author', reblog: 'original', filtered: reblog },
    },
    filters: [{ phrase: 'score', whole_word: true, irreversible: true, context: ['home'], expires_at: null }],
  });
}

test('home, public, and thread filters apply independently to posts and boosts', () => {
  const select = app.makeGetStatus();
  const state = store([filter('warn', ['home']), filter('hide', ['thread']), filter('hide', ['home'], '2000-01-01')], []);
  for (const id of ['original', 'boost']) {
    const get = contextType => select(state, { id, contextType });
    assert.equal(get('list:42').get('filter_titles'), 'Spoilers');
    assert.equal(get('home').get('filtered'), true);
    assert.equal(get('thread'), null);
    assert.equal(get('hashtag:sports').get('filtered'), false);
  }
  assert.equal(select(store([], [filter('hide', ['account'])]), { id: 'boost', contextType: 'account' }), null);
});

test('modern empty results override v1 keyword matches, while cached posts retain legacy filters', () => {
  const select = app.makeGetStatus();
  const props = { id: 'original', contextType: 'home' };
  assert.equal(select(store([]), props).get('filtered'), false);
  assert.equal(select(store(undefined), props), null);
  const legacyWarn = store(undefined).setIn(['filters', 0, 'irreversible'], false);
  assert.equal(select(legacyWarn, props).get('filtered'), true);
});

test('live notifications suppress sounds and previews for warns and drop hidden posts', () => {
  const state = store([]).setIn(['settings', 'notifications', 'quickFilter', 'active'], 'all');
  const alerts = [];
  globalThis.Notification = class {
    constructor(...args) { alerts.push(args); }
    addEventListener() {}
  };
  for (const action of ['warn', 'hide']) {
    const dispatched = [];
    const notification = {
      id: 'n', type: 'mention', account: { id: 'author', display_name: 'Author', note: '', emojis: [] },
      status: { filtered: [filter(action, ['notifications'])], content: '<p>Secret</p>' },
    };
    app.updateNotifications(notification, { 'notification.mention': 'Mention' }, 'en')(item => dispatched.push(item), () => state);
    assert.equal(dispatched.some(item => item.type === 'NOTIFICATIONS_UPDATE'), action === 'warn');
    assert.ok(dispatched.every(item => !item.meta?.sound));
    assert.equal(alerts.length, 0);
  }
});

test('a warned compact row keeps post text out of the DOM until Show more', () => {
  const select = app.makeGetStatus();
  const state = store([filter('warn', ['home'])]).setIn(['statuses', 'original', 'content'], 'Secret result');
  const status = select(state, { id: 'original', contextType: 'home' });
  const row = new app.Status.WrappedComponent({ status, hidden: true, muted: true });
  const html = () => app.renderToStaticMarkup(app.createElement(app.IntlProvider, { locale: 'en' }, row.render()));
  assert.match(html(), /Spoilers/);
  assert.match(html(), /Show more/);
  assert.doesNotMatch(html(), /Secret result/);
  row.setState = update => Object.assign(row.state, update);
  row.render().props.children.props.children.props.onReveal();
  assert.match(html(), /Secret result/);
});

test('profile media respects account filters before exposing thumbnails and alt text', () => {
  function media(action) {
    const attachment = app.fromJS({ description: 'Secret alt', preview_url: 'https://example.org/secret.jpg',
      type: 'image', status: { id: 'p', filtered: [filter(action, ['account'])] } });
    return new app.MediaItem({ attachment, displayWidth: 323 });
  }
  assert.equal(media('hide').render(), null);
  const row = media('warn');
  const html = app.renderToStaticMarkup(app.createElement(app.IntlProvider, { locale: 'en' }, row.render()));
  assert.match(html, /Spoilers/);
  assert.doesNotMatch(html, /Secret alt|secret.jpg/);
});
