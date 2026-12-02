# GitHub Pages

Production URL: https://matthewdeanmartin.github.io/old_mastodon/

Pages is configured for GitHub Actions. A main-branch push builds static files,
starts a pinned checkout of mastodon_mock with its uv lock, runs the unit tests and
the Chromium smoke tests, and publishes only after they pass. The full browser
suite runs on demand: Actions → Test and publish Pages → Run workflow, with
"full" ticked. Pull requests test without deploying.
The deploy job alone receives pages:write and id-token:write.

Before an owner-authorized push:

```sh
npm ci
npm run build
npm test
npm run test:e2e
npm audit
gh actions-lock --verify
gh actions-lock --verify-local
actionlint
uv tool run --no-build --python 3.14 zizmor@1.33.1 --offline --min-confidence medium .github/workflows
git diff --check
```

The official gh-actions-lock generator maintains .github/workflows/actions.lock,
including nested actions. Do not edit it manually. Run `gh actions-lock` and both
verification commands whenever a workflow dependency changes. No Dependabot is
configured. Production deploys do not need a repository secret or Mastodon token.

After publication check the root and /v1/ through /v4/, refresh each page, and
verify each Sign in button reaches the selected instance. The callback is that
version's canonical directory URL. Do not add SPA routing that consumes OAuth
query parameters before session restoration. The client creates an app per login,
uses state and S256 PKCE. All four versions request read/write/follow. Existing read-only sessions
require fresh authorization.

Owner live check: sign in to mastodon.social, approve the application, verify Home,
reload, follow the instance settings link, then log out. Repeat for each version.
Never log tokens, authorization codes, client secrets or private timeline content.

To roll back, use an owner-authorized revert of the offending source change and
push main to rebuild the prior source. Do not force-push or mutate published tags.
Re-running a successful older workflow can also rebuild its pinned source commit;
confirm the commit and resulting deployment in the Actions UI before doing so.
