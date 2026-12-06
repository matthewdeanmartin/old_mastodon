# Server-only features

Use the origin stored in the active version's OAuth session. Never assume
mastodon.social. A feature that requires the server's Rails session or private
web API gets an explicit **Visit your server for that** link.

Each version owns its `navigation.js`, `server-link.jsx` and `server-embed.jsx`.
These are small boundary adapters, not a shared client or replacement app.

| Feature | Destination / behavior |
| --- | --- |
| Profile editing | `/settings/profile` on the selected instance, including profile-header and dropdown controls. |
| Preferences | `/settings/preferences`; the small version footer also provides a direct handoff. |
| Push subscriptions and sounds | `/settings/preferences/notifications`. Remove unavailable sound toggles; do not call private push-subscription endpoints from Pages. Browser desktop notifications remain separate. |
| Account security, applications, moderation, invitations | Preserve the appropriate server path and qualify it with the session origin. Moderation links retain the specific report/account ID. |
| Server-managed filters | `/filters`, including the specific filter edit destination in v4. |
| Embed generation | The original Embed menu opens a short handoff with a server link and Close control. No `/api/web/embed` call or server-generated iframe is executed on Pages. Open the post on the server to obtain its embed code. |
| Post links opened in another tab | Keep the thread in the versioned client. Guest links include the selected server. |
| Profile links | Router links stay in the client. Server handoffs use the selected instance or the canonical profile URL. |
| Local logout | Keep the local action and original confirmation where present. It is not a server-only feature. |
| Column/layout settings | Keep original controls and account-scoped local persistence. Do not call `/api/web/settings`. |

Normal public API features stay in the original apps: posting, reactions,
relationships, polls, reports, lists and bookmarks. Requiring Ruby somewhere on
the server does not itself make a public API workflow server-only.

Server links contain no access token. They may require the user to sign in on
that server; the OAuth token is not a browser session cookie. Icon-only toolbar
controls retain their original icon and accessible name, with the handoff in
their tooltip. Text links display the handoff alongside their original label.

`server-handoffs.spec.cjs` exercises all four versions using both localhost and
127.0.0.1 instance origins against the actual mastodon_mock server. It verifies
settings/profile destinations, embed and notification handoffs, and the absence
of private Rails requests during those workflows. This is not a wildcard claim
about every hidden role-dependent screen.

When adding another server-only control, add an explicit adapter/import and a
reason in frontend-patches.json. Keep the immutable upstream snapshot intact.
Never silently redirect a failed public API request to an unrelated web page.
