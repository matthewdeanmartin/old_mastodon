import { test } from 'node:test';
import assert from 'node:assert/strict';
import { installDom, loadVersion, sampleAccount } from './helpers/contract.mjs';

installDom();
for (const version of ['v3', 'v4']) {
  test(version + ' imports only approved quote targets and resolves live updates by ID', async () => {
    const app = await loadVersion(version, `
      export { fromJS } from 'immutable';
      export { importFetchedStatus } from 'mastodon/actions/importer';
      export { default as statuses } from 'mastodon/reducers/statuses';
      export { TIMELINE_DELETE } from 'mastodon/actions/timelines';
    `);
    let state = app.fromJS({});
    const post = (id, content) => ({ id, content, account: sampleAccount(), emojis: [], media_attachments: [], spoiler_text: '' });
    const receive = data => app.importFetchedStatus(data)(action => {
      state = state.set('statuses', app.statuses(state.get('statuses'), action));
    }, () => state);
    const target = post('2', 'A');
    receive({ ...post('1', '<p>Comment</p><p class="quote-inline">fallback</p>'), quote: { state: 'accepted', quoted_status: target } });
    assert.equal(state.getIn(['statuses','1','quote','quoted_status_id']), '2');
    assert.equal(state.getIn(['statuses','1','content']), '<p>Comment</p>');
    receive({ ...post('2', 'Edited'), edited_at: '2026-01-01T00:00:00Z' });
    receive({ ...post('3', 'Older embedded copy'), quote: { state: 'accepted', quoted_status: target } });
    assert.equal(state.getIn(['statuses','2','content']), 'Edited');
    state = state.set('statuses', app.statuses(state.get('statuses'), { type: app.TIMELINE_DELETE, id: '2', references: [] }));
    assert.equal(state.hasIn(['statuses','2']), false);
    for (const kind of ['pending','revoked','rejected','muted_account','blocked_domain','unauthorized','unknown']) {
      receive({ ...post('1', 'Comment'), quote: { state: kind, quoted_status: target } });
      assert.equal(state.hasIn(['statuses','2']), false);
      assert.ok(state.getIn(['statuses','1','quote','message']));
    }
  });
}
