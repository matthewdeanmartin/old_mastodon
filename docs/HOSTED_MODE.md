# Hosting Old Mastodon for your server's users

This guide is for the admin of a Mastodon server who wants to offer Old Mastodon
to their own users, with sign-in as smooth as Mastodon's own web app.

The public copy on GitHub Pages works with any server, but each person has to
type their server's address and approve the app on Mastodon's "Authorize" screen,
once per version and browser tab. In **hosted mode**, your copy knows your server
and uses an app you registered and marked as trusted. Someone already logged in
to your server just sees a brief redirect and lands in the interface. Nothing to
type, nothing to approve.

No change to Mastodon's code is needed. You run one command in the Rails console
and put one small file next to the site.

## What your users will see

- They open, for example, `https://old.example.social/old_mastodon/v4.7/`.
- If they're logged in to your server in that browser, they are signed in after
  a redirect. If not, they get your server's normal login page first.
- **Sign out** returns them to Old Mastodon's sign-in screen, with your server
  filled in. It doesn't sign them straight back in.
- They can still type another server's address there; that uses the ordinary
  sign-in, with its Authorize screen.
- Their column layout and other interface settings are kept in their browser,
  per version. Mastodon doesn't let other apps read the layout saved by its own
  web app. A few preferences, such as content warnings and default post
  visibility, are read from your server.

## Before you start

You need:

- A Mastodon server you administer, with access to its Rails console.
- A place to serve static files over HTTPS. Use **a separate hostname** from
  your Mastodon server, such as `old.example.social`. Don't serve Old Mastodon
  from your Mastodon domain itself: any script on that domain can act with your
  users' logged-in Mastodon sessions.
- To build the site: Node.js 24 and npm (see [SELF_HOSTING.md](SELF_HOSTING.md)).

The examples use `https://example.social` for your Mastodon server and
`https://old.example.social/old_mastodon/` for the site. Replace both
throughout.

## 1. Build the site

```sh
git clone https://github.com/matthewdeanmartin/old_mastodon.git
cd old_mastodon
make install
make build
```

The site is in `dist/`. Copy it so that it is served at
`https://old.example.social/old_mastodon/`: the landing page at
`/old_mastodon/` and the versions at `/old_mastodon/v0/` through
`/old_mastodon/v5/`.

The build expects the `/old_mastodon/` path. To use another path, see "The
`/old_mastodon/` path" in [SELF_HOSTING.md](SELF_HOSTING.md).

## 2. Register the app on your server

Open the Rails console on your Mastodon server:

- Docker: `docker compose exec web bin/rails console`
- Installed from source: `cd ~/live && RAILS_ENV=production bin/rails console`

Paste the following, with your site's address in `site`:

```ruby
site = 'https://old.example.social/old_mastodon'
versions = %w[v0 v1 v2 v3 v4 v4.3 v4.7 v5]
app = Doorkeeper::Application.create!(
  name: 'Old Mastodon',
  website: "#{site}/",
  redirect_uri: versions.map { |v| "#{site}/#{v}/" }.join("\n"),
  scopes: 'read write follow push',
  superapp: true
)
puts({ client_id: app.uid, client_secret: app.secret }.to_json)
```

Copy the printed `client_id` and `client_secret`; you need them in the next
step.

What this does:

- `push` in the scopes lets users turn on browser notifications (a checkbox on
  Old Mastodon's sign-in screen).
- `superapp: true` tells Mastodon to skip its Authorize screen for this app.
  Mastodon's own web app uses the same flag. Without it, each user sees the
  Authorize screen once; Mastodon then remembers their approval of this app.
- The redirect addresses limit where Mastodon will send sign-ins for this app.
  Only list addresses you serve. Each must match exactly, including the
  trailing `/`.
- Users see the app as "Old Mastodon" under **Preferences → Account →
  Authorized apps**. As with Mastodon's own web app, they can't revoke a
  superapp there; you can, in step 6.

## 3. Add `old-mastodon.json`

Create `old-mastodon.json` in the site's root folder, next to the version
folders, so it is served at
`https://old.example.social/old_mastodon/old-mastodon.json`:

```json
{
  "server": "https://example.social",
  "client_id": "paste client_id here",
  "client_secret": "paste client_secret here",
  "auto_sign_in": true,
  "shared_sign_in": false
}
```

| Setting | Meaning |
|---|---|
| `server` | Your Mastodon server's address: `https://` and the domain, nothing else. |
| `client_id`, `client_secret` | From step 2. |
| `auto_sign_in` | `true` (default): open the server's sign-in straight away. `false`: show the sign-in screen with your server filled in, and sign in when the user clicks **Sign in**. That screen is also where people can turn on browser notifications, so choose `false` if you want to offer them. |
| `shared_sign_in` | `false` (default): each version and tab signs in on its own, which with a superapp is just a redirect. `true`: one sign-in is shared by all versions and tabs in that browser until the user signs out. See below. |

The `client_secret` isn't really secret here. Every visitor's browser downloads
this file, just as each browser holds its own secret in the ordinary sign-in.
The redirect addresses from step 2 are what protect your users.

Keep the file out of long-lived caches (or set a short cache time), so that
changes reach users.

### Should I turn on `shared_sign_in`?

- **Off (default).** Each tab keeps its sign-in only while it's open, which is
  the same as on GitHub Pages. With a superapp, a new tab or version just costs
  a redirect.
- **On.** Users switch versions and open tabs without any redirect. The cost is
  that the access token stays in the browser's local storage after the tab
  closes, until the user signs out. On a shared or public computer, that means
  the next person could use the account if the first one didn't sign out.
  Signing out in any version ends the shared sign-in. A token that stops working
  (revoked, or the user signed out elsewhere) is dropped automatically, and the
  user is signed in again.

## 4. Check it

1. In a browser where you're logged in to your Mastodon server, open
   `https://old.example.social/old_mastodon/v4.7/`. You should land in the
   interface without seeing an Authorize screen.
2. Try a few other versions, such as `v1/` and `v5/`.
3. Sign out from the interface's menu. You should see the sign-in screen with
   your server filled in, not be signed straight back in.
4. In a private window, open a version. You should get your server's normal
   login page, then the interface.

## 5. Tell your users

Link to `https://old.example.social/old_mastodon/` from your server's
announcement or about page. The landing page explains each version. For the
column layout question, a sentence like this helps: "Your Mastodon column layout
isn't copied over; set it up once in each version you use, and it's remembered
in your browser."

## 6. Changing or removing it

- **New versions of Old Mastodon:** rebuild (step 1) and copy `dist/` again,
  keeping your `old-mastodon.json`. If a release adds a version folder, add its
  address to the app:

  ```ruby
  app = Doorkeeper::Application.find_by!(name: 'Old Mastodon', superapp: true)
  app.update!(redirect_uri: app.redirect_uri + "\nhttps://old.example.social/old_mastodon/vNEW/")
  ```

- **Back to the ordinary sign-in:** delete `old-mastodon.json`. The site then
  behaves like the GitHub Pages copy.
- **Bring back the Authorize screen:** `app.update!(superapp: false)`.
- **An app created before notifications were supported:** allow them with
  `app.update!(scopes: 'read write follow push')`. Without that, signing in
  with the notifications box ticked fails with an invalid-scope error.
- **Sign everyone out of Old Mastodon:** delete the app, which revokes all of
  its tokens: `app.destroy!`. Then remove `old-mastodon.json`, or create a new
  app and update the file.

## Troubleshooting

| What you see | Likely cause |
|---|---|
| The ordinary sign-in screen with `mastodon.social` filled in | `old-mastodon.json` isn't found or isn't valid. Open its address in a browser: it must load as JSON. The browser console says why a file was ignored. |
| Mastodon says "The redirect uri included is not valid" | The page's address isn't in the app's redirect list exactly. Check `https` vs `http`, the path, and the trailing `/`. |
| Mastodon says "Client authentication failed" or the sign-in fails after the redirect | `client_id` or `client_secret` doesn't match the app. Print them again: `Doorkeeper::Application.find_by!(name: 'Old Mastodon').then { puts _1.uid, _1.secret }`. |
| The Authorize screen still appears | The app isn't a superapp: `app.update!(superapp: true)`. |
| A user is signed straight back in after signing out | Shouldn't happen. Signing out turns off automatic sign-in for that tab. If it does, please report it with the version and browser. |
| Users can't type another server | They can, from the sign-in screen after signing out. |

## How it works

**Old Mastodon's side.** Each version loads `../old-mastodon.json` when it
starts. Without the file, nothing changes: the public GitHub Pages copy has no
such file. With it, a sign-in to the configured server uses your app instead of
registering a new one (the ordinary sign-in registers a new app each time,
through `POST /api/v1/apps`), and, with `auto_sign_in`, starts right away.
The sign-in itself is unchanged: OAuth 2 with PKCE, so Old Mastodon never sees
a password, and afterwards it talks only to your server's public REST API with
the access token. Signing out ends the sign-in in that tab (and the shared one,
if `shared_sign_in` is on) and turns off this browser's notifications.

**Mastodon's side.** Mastodon's OAuth server is the Doorkeeper library.
Mastodon configures Doorkeeper to skip the Authorize screen for applications
whose `superapp` column is true; that is the flag its own web app uses, and it
is a database setting, not part of the public API. Separately, Mastodon skips
the screen when the user already holds a valid token for the same app and
scopes, which is why users of an app without `superapp` see the Authorize
screen only once. The authorized-apps page hides the Revoke button for
superapps. Cross-origin requests from your Old Mastodon site to `/api/*` and
`/oauth/token` are allowed by Mastodon's CORS settings, so the site can live on
its own hostname.

**Notifications.** Ticking the sign-in box adds the `push` scope to the
sign-in, and Old Mastodon then subscribes this browser through
`POST /api/v1/push/subscription`, using the VAPID public key your server
publishes in `/api/v2/instance`. One service worker (`push-sw.js`, at the
site's root) shows the notifications. Your server needs VAPID keys configured.

This guide is rehearsed against a real Mastodon 5.0.0 server: the repository's
`docker/hosted-mode` runs steps 2 and 3 exactly as written here, then checks
step 4 (and the notification subscription) in a browser.

## References

Mastodon documentation:

- [OAuth](https://docs.joinmastodon.org/spec/oauth/) and
  [OAuth scopes](https://docs.joinmastodon.org/api/oauth-scopes/), including `push`
- [`/oauth` methods](https://docs.joinmastodon.org/methods/oauth/) (authorize, token, revoke)
- [`/api/v1/apps`](https://docs.joinmastodon.org/methods/apps/) (how the ordinary sign-in registers its app)
- [`/api/v1/push/subscription`](https://docs.joinmastodon.org/methods/push/)
- [`/api/v1/preferences`](https://docs.joinmastodon.org/methods/preferences/) and
  [notifications, including the filtering policy](https://docs.joinmastodon.org/methods/notifications/)
- [Installing Mastodon](https://docs.joinmastodon.org/admin/setup/)

Mastodon source, v5.0.0:

- [Skip the Authorize screen for superapps](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/config/initializers/doorkeeper.rb#L175) (`skip_authorization`)
- [When the Authorize screen is skipped](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/app/controllers/oauth/authorizations_controller.rb#L32) (`can_authorize_response?`: superapp, or an existing matching token)
- [Reuse of access tokens](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/config/initializers/doorkeeper.rb#L50) and [PKCE (S256)](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/config/initializers/doorkeeper.rb#L56)
- [The `superapp` column](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/db/schema.rb#L995) of `oauth_applications`
- [No Revoke button for superapps](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/app/views/oauth/authorized_applications/index.html.haml#L30)
- [CORS for `/api/*`](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/config/initializers/cors.rb#L21) and [`/oauth/token`](https://github.com/mastodon/mastodon/blob/0406ba23be3de39ca5b0383ce83916e4b8645036/config/initializers/cors.rb#L24)
- [Doorkeeper's configuration options](https://doorkeeper.gitbook.io/guides/configuration/other-configurations) (`skip_authorization`, `reuse_access_token`)

This project:

- [`apps/hosted/hosted.mjs`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/apps/hosted/hosted.mjs): reads and checks `old-mastodon.json`, shared sign-in
- [`apps/v4.7/session.js`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/apps/v4.7/session.js): the sign-in (identical in every version)
- [`apps/adapter-push/push.mjs`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/apps/adapter-push/push.mjs) and [`site/push-sw.js`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/site/push-sw.js): notifications
- [`docker/hosted-mode/README.md`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/docker/hosted-mode/README.md): the rehearsal against a real Mastodon server
- [`tests/unit/hosted-config.test.mjs`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/tests/unit/hosted-config.test.mjs), [`tests/e2e/hosted-mode.spec.cjs`](https://github.com/matthewdeanmartin/old_mastodon/blob/main/tests/e2e/hosted-mode.spec.cjs): tests
