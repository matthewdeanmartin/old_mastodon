---
name: native-release
description: Update Old Mastodon's CHANGELOG.md and check release readiness for its Windows Tauri app and portable localhost archive. Use when preparing release notes, reviewing a draft, or checking whether release downloads exist.
---

# Old Mastodon changelog and releases

## Catch up the changelog

Use the root `CHANGELOG.md` for the project. The same eight clients run on the web, on localhost and in the Windows app, so a change to the picker or a historical interface can belong in these notes. Identify the affected versions and deployment when a change applies only to some of them.

Compare the working tree with the source tag of the last published GitHub Release. For the first release, the existing 0.1.0–0.3.0 headings describe earlier Pages deployments. Commit `b87ebcd` recorded the 0.3.0 changelog and is a baseline for catching up. Check the actual diff, visible strings and relevant tests, especially when a commit message is vague.

Add user-visible changes under `[Unreleased]`. Use the labels people see in the client. Distinguish something a user can build locally from something they can download. The localhost Make target generates `artifacts/old-mastodon-localhost.tar.gz`. Windows installer build instructions are in `spec/TAURI_RUNBOOK.md`. Check the release's asset list before writing that either download is available.

Validate from the repository root:

```sh
uvx --no-build --from keepachangelog-manager-fork==6.10.1 kaclm validate
```

## Draft, publish and attach artifacts

The workflows are `.github/workflows/draft-release.yml` and `.github/workflows/release.yml`.

1. On a changelog update on `main`, the draft workflow validates `[Unreleased]`, derives the proposed version and creates or updates the draft for the reviewed source commit. Keep the development notes under `[Unreleased]` while the draft is open.
2. The maintainer reviews the proposed version, notes and source commit, then publishes the draft on GitHub.
3. The `release: published` workflow builds from the published source commit and attaches `old-mastodon-localhost.tar.gz` to that release. Tauri stays out of release builds pending the maintainer’s local testing. Check the public **Assets** list and the download instructions in `docs/LOCALHOST.md`. GitHub's automatic source archives contain the checkout.
4. A separate job proposes the promoted changelog in a follow-up PR. For the bot to open that PR, enable **Allow GitHub Actions to create and approve pull requests** in the repository’s Actions settings. The archive upload runs independently. Keep the published tag on its original source commit.

Check `.github/workflows/` for the stages actually implemented. The Pages workflow deploys the static site. A successful Pages run alone does not establish that a draft, installer or portable download exists. Preparing notes grants no permission to commit, push, dispatch a workflow, create a release, tag or publish.
