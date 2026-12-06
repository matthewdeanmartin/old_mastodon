import assert from 'node:assert/strict';
import { test } from 'node:test';
import { installDom, loadVersion } from './helpers/contract.mjs';

installDom();

for (const version of ['v3', 'v4']) {
  test(version + ' uses instance limits in the composer, uploads and new polls', async () => {
    const app = await loadVersion(version, `
      export { applyServerFeatures, serverFeatures } from '../adapter-backfill/server-features.mjs';
      export { default as Form } from 'mastodon/features/compose/components/compose_form';
      export { default as Counter } from 'mastodon/features/compose/components/character_counter';
      export { default as reducer } from 'mastodon/reducers/compose';
      export { addPoll, uploadCompose } from 'mastodon/actions/compose';
      export { fromJS } from 'immutable';
    `);
    const configure = configuration => app.applyServerFeatures({ instance: { configuration } });
    configure({
      statuses: { max_characters: 700, characters_reserved_per_url: 31, max_media_attachments: 2 },
      polls: { max_options: 8, max_characters_per_option: 80, min_expiration: 600, max_expiration: 3600 },
    });
    const props = { text: 'x'.repeat(668) + ' https://example.org/post', spoiler: false };
    const form = new app.Form.WrappedComponent(props, {});
    assert.equal(form.getCharacterCount(), 700);
    assert.equal(form.canSubmit(), true);
    form.props = { ...props, spoiler: true, spoilerText: '!' };
    assert.equal(form.canSubmit(), false);
    const counter = new app.Counter({ max: 700, count: form.getCharacterCount() });
    assert.equal(counter.render().props.children, -1);

    const limits = app.serverFeatures();
    assert.deepEqual(limits.pollDurations, [1800, 3600]);
    assert.equal(limits.maxOptions, 8);
    assert.equal(limits.maxOptionChars, 80);
    assert.equal(app.reducer(undefined, app.addPoll()).getIn(['poll', 'expires_in']), 3600);
    const dispatched = [];
    const state = app.fromJS({ compose: { media_attachments: [{}], pending_media_attachments: 1 } });
    app.uploadCompose([{ size: 1 }])(action => dispatched.push(action), () => state);
    assert.equal(dispatched.length, 1);
    assert.equal(dispatched[0].message.id, 'upload_error.limit');

    configure({ statuses: { max_characters: -1 }, polls: {} });
    assert.equal(limits.maxChars, 500);
    assert.equal(limits.urlChars, 23);
    assert.equal(limits.maxAttachments, 4);
    assert.equal(app.reducer(undefined, app.addPoll()).getIn(['poll', 'expires_in']), 86400);
  });
}
