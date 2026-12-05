# Run Old Mastodon on localhost

Use this guide to run a personal copy on your computer. Your browser talks directly to your usual Mastodon server. You can keep using the public site, its installed PWA or the desktop app at the same time.

## Start your copy

1. Install Node.js 24, which includes the program that serves the local files.
2. Open [Old Mastodon releases](https://github.com/matthewdeanmartin/old_mastodon/releases) and download **old-mastodon-localhost.tar.gz** under **Assets**. The release workflow attaches it after publication. If there is no release with that file yet, follow the [source build instructions](SELF_HOSTING.md#build) and run `npm run serve` from the checkout. GitHub’s **Source code (tar.gz)** contains the checkout and requires that build.
   Extract the portable archive into an empty folder with `tar -xzf /path/to/old-mastodon-localhost.tar.gz`. You should see `dist`, `scripts` and `LICENSE`.
3. Open a terminal in the extracted folder and run:

   ```sh
   node scripts/serve.mjs
   ```

4. Leave that terminal open. On the same computer open **http://127.0.0.1:4187/old_mastodon/**. Pick a version, enter your Mastodon server's HTTPS address and approve sign-in there. Check that the local timeline opens and still loads after a refresh.

The local server listens only on your own computer. Keep using the same URL because the browser associates settings and sign-in with its origin. The picker can also install this localhost copy as a PWA. A local PWA still needs the terminal running, and live timelines need a connection to the Mastodon server.

## Stop, restart and update

Press Ctrl+C in the terminal to stop serving the files. Restart with the same command from the same folder. Use the client's **Sign out** action when you want to revoke account access.

For an update, extract the newer archive in a separate folder. Stop the running copy and start the newer one. To roll back, stop it and start the previous folder's copy. Both use the same browser address and your posts stay on your Mastodon server.

## If something goes wrong

- **Node cannot find the script.** Open the terminal in the folder containing both `scripts` and `dist`.
- **404.** Use the complete address including the trailing slash. Confirm that `dist/index.html` exists.
- **Port 4187 is busy.** Open the local URL to check whether your copy is already running in another terminal.
- **The server rejects the callback.** Ordinary local sign-in registers `http://127.0.0.1:4187/old_mastodon/signed-in/`. If the instance requires an HTTPS redirect, use the public site or an [HTTPS-hosted copy](SELF_HOSTING.md).
- **You received source code instead of the portable archive.** Follow the [source build instructions](SELF_HOSTING.md). Maintainers can produce the portable archive with `make localhost-archive`.

The local server sends a Permissions Policy disabling accelerometer, gyroscope and magnetometer access. Plain GitHub Pages does not offer custom response-header configuration. A self-host can set these headers at its web server. [Permissions Policy](https://developer.chrome.com/docs/privacy-security/permissions-policy)
