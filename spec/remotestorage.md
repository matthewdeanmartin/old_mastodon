# Portable preferences and remoteStorage

Use **Client settings → Export settings file** on the first device and **Import settings file** on the second. This works on a standard static installation, including GitHub Pages. It moves your language, per-interface languages, appearance, layout and Mastodon website preferences such as reduced motion and confirmation dialogs. Each device keeps its own sign-ins, registered OAuth apps, push subscriptions and “Stay signed in” choice.

## Choosing a storage account

| Option | Cost | When to choose it |
| --- | --- | --- |
| 5apps Storage | Free public beta | First choice for testing native remoteStorage. Sign up, enter `your_username@5apps.com` in Client settings and authorize the `old-mastodon` storage scope. [5apps Storage](https://5apps.com/storage) · [remoteStorage provider directory](https://remotestorage.io/servers) |
| Dropbox Basic | Free, 2 GB | Convenient if you already use Dropbox. Choose **Connect Dropbox** on a deployment whose operator has configured the remoteStorage.js adapter. [Dropbox Basic](https://help.dropbox.com/plans/dropbox-basic-faq) |
| Dropbox Plus | Paid, 2 TB | Uses the same adapter and setup. Basic has ample space for a preferences file. Plus makes sense if you already want the space for other files. [Dropbox plans](https://www.dropbox.com/plans) |
| Self-hosted armadietto | Open-source software, plus any hosting costs | Choose this for a native remoteStorage account on a domain you control. The project directory links to packages for YunoHost, Cloudron and other hosts. It also lists Kosmos for people who have a membership invitation. [remoteStorage servers](https://remotestorage.io/servers) |

To try a separate client with the same 5apps account, Notes Together is a note editor that supports remoteStorage. It asks for its own data scope. [Notes Together](https://notestogether.hominidsoftware.com/) · [remoteStorage apps](https://remotestorage.io/apps)

## Enable the experiment on a test deployment

Edit the deployed `old-mastodon.json` alongside the version directories. Keep any existing hosted sign-in settings. The following enables native remoteStorage on a personal static deployment. Omitting `remote_storage` or setting it to `false` keeps the standard build in local-file mode. The production Pages configuration ships with the flag off.

```json
{
  "hosted": false,
  "remote_storage": true
}
```

Open **Client settings** and enter the storage address your provider assigned. Approve access on the provider's page. Repeat on the other device. An empty account receives the first device's preferences. If the account already contains different preferences, the new device asks which copy to use.

### Using Dropbox through remoteStorage.js

1. The site operator registers a scoped Dropbox API app. For a private test, choose **App folder** to limit its reach and confirm that your registration offers all the permissions below. [Dropbox App Console](https://www.dropbox.com/developers/apps/create) · [Dropbox access types](https://docs.dropboxapi.com/dropbox-api/docs/get-started/quick-start)
2. On **Permissions**, enable and save the scopes requested by the pinned remoteStorage.js adapter: `account_info.read`, `files.metadata.read`, `files.metadata.write`, `files.content.read`, `files.content.write`, `sharing.read` and `sharing.write`. The adapter requests the sharing scopes during authorization. Old Mastodon writes its document under a private path. [remoteStorage.js Dropbox setup](https://remotestorage.io/rs.js/docs/dropbox-and-google-drive.html)
3. Under **OAuth 2 → Redirect URIs**, register the exact Client settings URL, including its trailing slash. Examples are `https://OWNER.github.io/old_mastodon/settings/`, `https://example.com/settings/` and `http://localhost:4193/xyzzy/settings/`. Register each installation you plan to test. Omit the `?from=` query. [Redirect URI guidance](https://remotestorage.io/rs.js/docs/dropbox-and-google-drive.html)
4. Add `"dropbox_app_key": "YOUR_PUBLIC_APP_KEY"` alongside `"remote_storage": true` in the installation's JSON file. The app key is public. Keep the app secret and tokens out of the site. The library handles the authorization code, PKCE verifier and token exchange.
5. The user chooses **Connect Dropbox**, approves the request and returns to Client settings. Use the same Dropbox account and app registration on each device. With App folder access, the adapter's `/remotestorage/old-mastodon/preferences.json` lives inside that app's Dropbox folder. The same sync controls work with either provider.

## File compatibility

The download is named `old-mastodon-preferences.json`. Its integer `version` belongs to the file format. Old Mastodon release numbers and upstream interface names such as `v4.3` and `v4.7` have independent lifecycles. A minimal valid format-1 file is shown below.

```json
{
  "format": "old-mastodon-preferences",
  "version": 1,
  "layout": "advanced",
  "versionLanguages": { "v4.3": "fr" },
  "web": { "reduce_motion": true, "emoji_style": "native" }
}
```

- A full export includes every supported choice. An explicit `null` restores its default. An omitted field keeps the recipient's current choice.
- Readers accept additional fields, web preference names and interface versions. They apply only recognized settings. Exporting again includes the settings that release understands. Updating a remote document also preserves unknown fields already on the provider.
- Keep format 1 for additive fields. Preserve the meanings, types and allowed values of existing fields. For a breaking change, introduce a new format version, keep a reader for format 1 and add migration fixtures. A reader encountering a newer incompatible version or an invalid known value rejects the whole file before writing preferences.
- Compatibility begins with the first Old Mastodon release containing the importer. Older installations can upgrade and export their already-saved preferences. File import and remote sync share the same reader and 64 KiB limit.

## Sync and rollout

Client settings loads the bundled remoteStorage.js only when the installation enables it. The browser discovers native providers through WebFinger and requests read/write access to the private `old-mastodon` scope. Both backends read and write the same document through the library. The app checks for changes when Client settings opens, regains focus or records a preference change. Open Client settings after changing a preference from a version picker or historical interface to sync it.

Each device records its last synced settings for the connected account. A change on just one side travels to the other. If both sides have changed, choose **Use settings from storage** or **Use this device’s settings**. The client requests conditional writes using the provider revision. Native servers must support revisions. The pinned Dropbox adapter checks metadata before upload in a separate request, so simultaneous Dropbox uploads still have a race window. Test that case before enabling Dropbox for production. [Adapter source](https://github.com/remotestorage/remotestorage.js/blob/v2.0.0-beta.10/src/dropbox.ts)

**Before enabling on public Pages**

1. Run `npm run build`, `npm run test:unit` and `npx playwright test portable-settings`. The browser tests exercise the shipped subdirectory build, a file round trip in a fresh browser, conflict decisions on two devices and the Dropbox adapter with simulated provider responses.
2. On a separate test installation, use real accounts on 5apps and Dropbox. Verify consent, denial, token renewal, disconnect/reconnect and an offline edit. Restore a JSON export in a fresh browser and check a historical interface after reloading it.
3. Try simultaneous changes on both devices, including first upload into an empty Dropbox folder. Keep Dropbox disabled if concurrent writes can lose an edit. Native remoteStorage can be tested without configuring a Dropbox key.
4. To turn the experiment off, remove `remote_storage` or set it to `false` and reload Client settings. Local JSON import/export remains available. Users can disconnect in Client settings before rollback, or revoke the grant at their storage provider.
