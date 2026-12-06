import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom, loadVersion } from './helpers/contract.mjs';
installDom();
for (const version of ['v3', 'v4']) test(version + ' quote drafts survive failures and clear on publish or edit', async () => {
  const app = await loadVersion(version, `
    export { fromJS } from 'immutable';
    export { default as reduce } from 'mastodon/reducers/compose';
    export * from '../adapter-backfill/compose-quote.mjs';
    export { applyServerFeatures, noteServerData, serverFeatures } from '../adapter-backfill/server-features.mjs';
    export { quoteMenu } from '../adapter-backfill/quote-actions';
  `);
  let draft = app.reduce(undefined, {});
  assert.deepEqual(app.quoteParams(draft), {});
  app.noteServerData({ account: {}, content: 'old server', quote: null });
  assert.equal(app.serverFeatures().quotes, false);
  app.applyServerFeatures({ instance: { version: '4.5.0' } });
  const post = app.fromJS({ id: '42', account: { id: 'author' }, visibility: 'public', quote_approval: { current_user: 'manual' } });
  assert.equal(app.quoteMenu(post, 'me', () => {}, {})[0].text, 'Request to quote');
  draft = app.reduce(draft, { type: app.CHANGE_QUOTE, target: post });
  draft = app.reduce(draft, { type: app.CHANGE_QUOTE_POLICY, policy: 'followers' });
  draft = app.reduce(draft, { type: 'COMPOSE_SUBMIT_FAIL' });
  assert.deepEqual(app.quoteParams(draft), { quote_approval_policy: 'followers', quoted_status_id: '42' });
  assert.deepEqual(app.quoteParams(draft.set('id', 'editing')), {});
  assert.equal(app.quoteParams(draft.set('privacy','private')).quote_approval_policy, 'nobody');
  assert.equal(app.quoteParams(app.reduce(draft, { type: 'COMPOSE_SUBMIT_SUCCESS' })).quoted_status_id, undefined);
  assert.equal(app.quoteMenu(post.setIn(['quote_approval','current_user'], 'denied'), 'me', () => {}, {}).length, 0);
});
