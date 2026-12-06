# Hosted-mode rehearsal

Proves [docs/HOSTED_MODE.md](../../docs/HOSTED_MODE.md) works, against a real
Mastodon 5.0.0 server running in Docker. It follows the runbook: the Ruby snippet
(step 2) and the `old-mastodon.json` (step 3) are taken from the runbook as
written, with only the example addresses swapped in. If someone edits those
parts of the runbook, the rehearsal uses the edited version, or stops and says
what it can no longer find.

## Use

Needs Docker (Docker Desktop on Windows is fine), and port 443 free on
127.0.0.1.

```sh
npm run build          # the site that gets hosted (dist/)
make hosted-up         # start Mastodon + Old Mastodon, do runbook steps 2–3
make hosted-test       # runbook step 4, in a browser
make hosted-down       # stop and delete everything, including the data
```

(`node scripts/hosted-mode.mjs up|test|down` does the same without make.)

The first `up` downloads Mastodon's images (about 1 GB) and sets up its
database, which takes a few minutes. After that it takes about a minute.

## What runs

| Address | What |
|---|---|
| `https://mastodon.localhost` | Mastodon 5.0.0: web, streaming, sidekiq, PostgreSQL, Redis |
| `https://old.localhost/old_mastodon/` | Old Mastodon from `dist/`, with the generated `old-mastodon.json` |

Browsers treat `*.localhost` as this machine, so no hosts-file changes are
needed. Caddy provides HTTPS (Mastodon requires it) with its own local
certificate authority; the test browser accepts it, and a normal browser will
show a warning you can click through. The test user's email and password are
printed by `up` and saved in `generated/credentials.json`.

## What `test` checks (runbook step 4)

1. A browser not logged in to the server is sent to the server's login page,
   then lands in Old Mastodon v4.7 with **no Authorize screen** (every visit to
   `/oauth/authorize` is an immediate redirect), and can post.
2. v3, v5 and v0 then sign in with just a redirect: no login, no Authorize
   screen.
3. Signing out shows the sign-in screen with the server filled in, and doesn't
   sign straight back in.
4. With `shared_sign_in` on, a second version in a new tab is signed in without
   going to the server at all.
5. Push notifications: with the runbook's app (scope includes `push`), ticking
   the sign-in screen's box gets a token with `push`, and the server stores the
   subscription. (The browser's own push service is stood in for; delivering a
   real notification needs a real browser and push service.)

## Files

- `compose.yaml`: the services (following Mastodon's own `docker-compose.yml`) and Caddy.
- `Caddyfile`: HTTPS and the two sites.
- `.env.production`, `generated/`: created by `up` (secrets, credentials, the
  config file); git-ignored and deleted by `down`.
- `../../scripts/hosted-mode.mjs`, `../../tests/hosted/`,
  `../../playwright.hosted.config.cjs`: the script and the browser checks.
