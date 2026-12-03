// Contract smoke, group 2: each version's own React (16, 18 or 19) renders our
// adapter components and a few central Mastodon components to HTML, with that
// version's react-intl and Immutable. Catches React or library upgrades that
// remove APIs the code uses (React 19 dropped string refs and function-component
// defaultProps, for example). Happy path only: render and check the text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VERSIONS, isWorkspace, installDom, loadVersion, sampleAccount } from './helpers/contract.mjs';

installDom();
const server = 'https://example.social';

const classicEntry = version => `
  import * as React from 'react';
  import { renderToString } from 'react-dom/server';
  import { IntlProvider } from 'react-intl';
  import { fromJS } from 'immutable';
  import * as DisplayName from 'mastodon/components/display_name';
  import * as RelativeTimestamp from 'mastodon/components/relative_timestamp';
  ${['v3', 'v4'].includes(version) ? "import * as ShortNumber from 'mastodon/components/short_number';" : 'const ShortNumber = null;'}
  import VersionLinks from './version-links';
  import ServerEmbed from './server-embed';
  import ServerLink from './server-link';
  export { React, renderToString, IntlProvider, fromJS, DisplayName, RelativeTimestamp, ShortNumber, VersionLinks, ServerEmbed, ServerLink };
`;
const workspaceEntry = () => `
  import * as React from 'react';
  import { renderToString } from 'react-dom/server';
  import { IntlProvider } from 'react-intl';
  import { MemoryRouter } from 'react-router-dom';
  import { createAccountFromServerJSON } from 'mastodon/models/account';
  import * as DisplayName from 'mastodon/components/display_name';
  import * as RelativeTimestamp from 'mastodon/components/relative_timestamp';
  import * as ShortNumber from 'mastodon/components/short_number';
  import VersionLinks from './version-links';
  import ServerEmbed from './server-embed';
  import ServerLink from './server-link';
  export { React, renderToString, IntlProvider, MemoryRouter, createAccountFromServerJSON, DisplayName, RelativeTimestamp, ShortNumber, VersionLinks, ServerEmbed, ServerLink };
`;
// A module's component, whether it is the default or a named export.
const component = (module, name) => module?.default?.default ?? module?.default ?? module?.[name];

for (const version of VERSIONS) {
  test(`${version} renders its adapter components and core Mastodon components`, async () => {
    sessionStorage.setItem(`old-mastodon:${version}:session`, JSON.stringify({ origin: server, token: 't', scope: 'read write follow', accountId: '1001' }));
    const m = await loadVersion(version, isWorkspace(version) ? workspaceEntry() : classicEntry(version));
    const h = m.React.createElement;
    const render = element => {
      let tree = h(m.IntlProvider, { locale: 'en', messages: {}, onError: () => {} }, element);
      if (m.MemoryRouter) tree = h(m.MemoryRouter, null, tree);
      return m.renderToString(tree);
    };

    // Ours: the Old Mastodon footer section, the embed dialog and a server link.
    assert.match(render(h(component({ default: m.VersionLinks }), {})), /Other versions/);
    assert.match(render(h(component({ default: m.ServerEmbed }), { onClose: () => {} })), /example\.social/);
    assert.match(render(h(component({ default: m.ServerLink }), { path: '/settings/profile' }, 'Edit profile')), /href="https:\/\/example\.social\/settings\/profile"/);

    // Mastodon's: a display name, a relative time and (v3+) a short number.
    const account = isWorkspace(version)
      ? m.createAccountFromServerJSON(sampleAccount())
      : m.fromJS({ ...sampleAccount(), display_name_html: 'Alice Example' });
    const DisplayName = component(m.DisplayName, 'DisplayName');
    assert.match(render(h(DisplayName, { account })), /Alice Example/);
    const RelativeTimestamp = component(m.RelativeTimestamp, 'RelativeTimestamp');
    assert.match(render(h(RelativeTimestamp, { timestamp: new Date(Date.now() - 3 * 60 * 1000).toISOString() })), /3/);
    if (m.ShortNumber) {
      const ShortNumber = component(m.ShortNumber, 'ShortNumber');
      assert.match(render(h(ShortNumber, { value: 1500 })).replace(/<[^>]+>/g, ''), /1\.5K/);
    }
  });
}
