# Streaming and recovery

Each version owns `stream-transport.js` and `stream.js`. They are intentionally
independent copies until a later service-layer decision. The transport discovers
`urls.streaming_api` from the selected instance's public v1 instance endpoint;
it does not assume the REST and streaming hosts are the same. A discovery failure
tries the selected origin. An invalid advertised endpoint falls back to polling.

Only WSS is accepted remotely. WS is allowed for loopback HTTP development.
Credentials, query strings and fragments in advertised endpoints are rejected.
The OAuth token is supplied as the WebSocket subprotocol, never a URL parameter.
This is an authorization style supported by the
[official streaming API](https://docs.joinmastodon.org/methods/streaming/).

Connections have a ten-second handshake timeout and exponential reconnect delay,
with jitter and a thirty-second base cap. Online/offline events reconnect or close
the socket. Each subscription has one cancellable polling interval while offline;
disconnecting a column clears sockets, timers and browser listeners. V3/v4's old
recursive fallback timers are removed because their adapters own that lifetime.
Reconnection refreshes missed timeline/notification entries through the original
actions. Incoming JSON goes through the same HTML sanitation and string-ID
normalization as REST before reaching the original reducers.

V1/v2 now process `status.update`. V2's normalizer invalidates cached rendered HTML
when content or the content warning changes. V1 merges streaming arrivals with
initial HTTP responses and deduplicates reconnect overlap without converting IDs
to numbers. V3/v4 retain their existing update handlers.

## Limits

Polling can recover new entries but cannot reconstruct every edit/deletion missed
while disconnected. A reload is still needed to reconcile those cases. Delivery
depends on the server's stream permissions; disabled public streams use polling.
Media-only, remote-only and hashtag combinations require additional acceptance
cases. Push subscriptions and sound settings remain explicit server handoffs.

## Test harness boundaries

Tests use the real pinned mastodon_mock HTTP routes, OAuth/database checks,
serialization and event bus. `scripts/mock_streaming.py` fills two gaps in that
revision: protocol-header authentication is translated internally to its older
query-token lookup, and disconnect events cancel its send-only loop so the real
route's finally block unsubscribes. The browser URL and access log contain no
token. The bridge echoes the requested subprotocol only after the mock accepts.

`serve-mock.py` also puts CORS outside the mock's fault middleware. Otherwise an
injected 429 becomes an opaque browser network failure. These are test-only
adaptations, not production transports or fabricated timeline responses. Remove
them when a reviewed, pinned mock update provides equivalent behavior. No sibling
repository was modified in this batch.

Run `npx playwright test streaming` for live update/edit/delete, reconnect gap
recovery, column unsubscribe, token-free URLs and polling fallback. Newer API
payload tests use the mock's explicit fault-injection API; those fixtures do not
claim the pinned mock natively produces every newer Mastodon entity.
