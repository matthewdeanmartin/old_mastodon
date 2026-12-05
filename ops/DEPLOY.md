# GitHub Pages

| Channel | URL | How it changes |
| --- | --- | --- |
| Canary | [Open canary](https://matthewdeanmartin.github.io/old_mastodon/canary/) | A passing push to `main`, or a manual **Test and publish canary** run on `main`. |
| Production | [Open production](https://matthewdeanmartin.github.io/old_mastodon/) | **Actions → Publish tested canary to production → Run workflow** on `main`. |

## Test on canary and promote

1. The canary workflow builds all eight clients and runs unit and Chromium smoke tests against the pinned mock server. CI uses the nested `/old_mastodon/canary/` mount. Pull requests run tests only. For the full browser suite, run **Test and publish canary** with **full** checked.
2. Open canary and check the clients you changed. Test a direct version URL, a hash route after refresh, Client settings and a sign-in round trip. The canary callback is `/old_mastodon/canary/signed-in/`; the production callback is `/old_mastodon/signed-in/`. The manifests and client assets also resolve relative to their installation.
3. In **Actions → Publish tested canary to production**, click **Run workflow** with the default branch (`main`). It promotes whichever canary is live when the publishing job starts. The run summary records the promoted commit.
4. Verify the root picker and a client from production. The root `build-commit.txt` identifies the promoted source. The preview stays available at `canary/`.

The two URLs share a browser origin. Preferences, remembered sign-ins and other origin-wide storage can be shared. Use a separate browser profile for canary when testing sign-out, push notifications, or settings changes against a live account.

## How publishing preserves production

Pages serves one complete site artifact. Like Mawkingbird, this repository keeps assembled files on a generated `gh-pages` branch. Keep **Settings → Pages → Source** set to **GitHub Actions**. The publisher uses the repository's `GITHUB_TOKEN` and needs write access to that generated branch. Both channels share one publishing concurrency group.

Each attempt stages a snapshot named for its Actions run ID and attempt. The next publisher restores the snapshot corresponding to the **last successful github-pages deployment**. A failed submission can leave a commit on `gh-pages`; its files do not become the starting point for the next canary. Canary replaces only its subtree. Production copies the tested canary to the root, removing obsolete root files and preserving the canary directory and any root `CNAME`. The combined site must fit the published Pages size limit. [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

**First deployment with this workflow.** For an existing Actions-hosted installation, the publisher downloads the `github-pages` artifact from the exact run that last deployed production. An expired or inaccessible artifact stops migration before deployment. If it has expired, the owner can manually re-run the original production workflow for that exact source to renew its artifact, then re-run the canary publisher. Re-running the legacy workflow itself republishes production. Subsequent publications use the durable snapshot on `gh-pages`. A new fork with no live site starts with a canary link at its root until its first manual promotion.

**Rollback.** Revert the source change on `main`, let the canary build and tests finish, verify it, then run **Publish tested canary to production**. Releasing the localhost archive is a separate workflow. Its changelog-only commit and PR title carry `[skip ci]`. Keep the marker if editing the squash or merge message.

## Search on GitHub Pages

The portable build supplies the public HTML and its route groups in `public-pages.json`. When publishing a canary, the publisher tags each HTML document `noindex, nofollow`. Promotion removes that preview-only tag, restores the historical client documents byte for byte, and adds absolute search and social URLs to the registered public pages using the actual Pages address. The production sitemap is generated from the promoted artifact. The picker, comparisons and two English guides are the only entries.

After the first production promotion, submit [the project sitemap](https://matthewdeanmartin.github.io/old_mastodon/sitemap.xml) in the Search Console URL-prefix property for `https://matthewdeanmartin.github.io/old_mastodon/`. Inspect the English picker and a translated comparison to verify Google's selected canonical.

Crawlers need to fetch a preview once to see its indexing directive. Only a robots file at the account site's root can prohibit crawling the project path. If the account site later manages crawl traffic there, the rule for this project is `Disallow: /old_mastodon/canary/`. Allow previously indexed previews to be recrawled and dropped before blocking their fetches. [Google's robots rules](https://developers.google.com/crawling/docs/robots-txt/robots-txt-spec)

## Local pipeline checks

```sh
npm ci
npm run build
npm test
npm run test:e2e
npm audit
python -X utf8 -B -m unittest discover -s tests/pages
OLD_MASTODON_TEST_CANARY=1 npm run test:smoke
gh actions-lock --verify
gh actions-lock --verify-local
actionlint
uv tool run --no-build --python 3.14 zizmor@1.33.1 --offline --min-confidence medium .github/workflows
git diff --check
```

Run the browser check after installing the dependencies and building `dist/`. The official `gh actions-lock` generator maintains `.github/workflows/actions.lock`.
