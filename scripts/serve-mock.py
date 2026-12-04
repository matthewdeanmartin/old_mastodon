"""Run the pinned mastodon_mock with IDs too large for JavaScript numbers.

The mock normally uses millisecond IDs, which hide precision bugs in old UIs.
Its real HTTP routes, database, OAuth, validation and serializers run unchanged.
The WebSocket bridge supplies missing protocol-token support and disconnect
cleanup; see mock_streaming.py. Keep these shims in sync with the
mock-server commit pinned in the Pages workflow.
"""

from itertools import count

import mastodon_mock.ids as mock_ids
import mastodon_mock.cli as cli
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from mastodon_mock.config import MastodonMockConfig
from mock_streaming import ProtocolTokenBridge

mock_ids._counter = count(115999999999999991)
original_create_app = cli.create_app


def create_app(config: MastodonMockConfig) -> FastAPI:
    """Add the documented protocol bridge to the real mock application."""
    app = original_create_app(config)
    # The pinned mock's fault middleware sits outside its normal CORS layer.
    # Let browser tests observe real injected 429/503 responses, not CORS errors.
    app.add_middleware(CORSMiddleware, allow_origins=["http://127.0.0.1:4187", "http://127.0.0.1:4188"],
                       allow_methods=["*"], allow_headers=["*"],
                       expose_headers=["Link", "Retry-After", "X-RateLimit-Reset"])
    app.add_middleware(ProtocolTokenBridge)
    return app


cli.create_app = create_app

if __name__ == "__main__":
    raise SystemExit(cli.main())
