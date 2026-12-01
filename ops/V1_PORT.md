# v1 original application port

Source: v1.6.1, commit 4c14ff659b8a03c69123ef7b78f4db5c137deeb0.

`apps/v1/frontend/` is a complete copy of upstream app/javascript. The original
components, Redux reducers/actions, screen tree, composer, columns, styles, icons
and fonts provide the authenticated UI. `apps/v1/main.jsx` only supplies login,
initial state and the original application's Provider/IntlProvider/Router setup.
HashRouter replaces BrowserRouter for GitHub Pages. The Route around the UI must
remain: it propagates location through the original Redux-connected component.

There are no textual source patches hidden in the compiler. `v1-compat.mjs` only
handles module resolution and Babel compilation of legacy decorators and class
fields. All source changes are in the editable frontend or explicit adapters.

```sh
node scripts/source-diff.mjs
git diff --no-index upstream/v1/app/javascript apps/v1/frontend
```

The second command exits 1 when differences exist. At Sprint 01 completion,
323 of 348 original v1 frontend files are byte-identical; 25 have narrow edits.
v2–v4 have full, untouched editable copies pending their respective sprints.

Adaptations:

- api.js redirects original Axios actions to the selected instance, sanitizes
  incoming HTML, retains string IDs, checks pagination origins and translates
  the retired v1 search endpoint to v2 search/hashtag response shape.
- The bootstrap replaces Rails initial state and requests read/write/follow.
  Existing read-only preview sessions must sign in again before using the app.
- settings.js stores original UI preferences by instance/account in localStorage
  instead of calling the private Rails `/api/web/settings` endpoint.
- Server settings links point to the instance. Logout clears the tab's session.
- Emoji and font assets ship beneath the version directory.
- Number conversions on account/status IDs are replaced with strings to avoid
  precision loss. UI array indexes and emoji codepoints remain numeric.
- Route location is passed through original pure components for navigation and
  mobile tab updates under the current build/runtime combination.
- scroll.jsx bridges the unpublished historical router-scroll fork without
  changing the original scrollable child markup.
- Home/notifications use the upstream 20-second polling fallback. Authenticated
  WebSocket streaming and public-timeline polling remain Sprint 02 work.

Known limits: the full daily-use matrix is not validated yet. Media uploads,
alt text, reports, search, follow/mute/block, pinned/reordered columns and large-ID
fixtures need explicit end-to-end coverage. Sounds and push registration are not
enabled. Existing upstream help links still need the link audit in Sprint 03.
No automated write touches a real instance. Live account checks remain separate.
