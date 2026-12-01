"""Test-only bridge for the pinned mock's missing WebSocket protocol-token support.

Keep the real mock route, database authorization, serializers and event bus. The
browser sends the real Mastodon protocol; this bridge translates it internally
for the older mock. Also deliver disconnects to its send-only socket loop so its
finally block releases subscriptions. No production build imports this module.
"""

import asyncio
from contextlib import suppress
from urllib.parse import parse_qsl, urlencode

from starlette.types import ASGIApp, Message, Receive, Scope, Send


class ProtocolTokenBridge:
    """Adapt protocol authentication and disconnect lifetime only."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "websocket":
            await self.app(scope, receive, send)
            return
        protocols = scope.get("subprotocols", [])
        if len(protocols) != 1:
            await send({"type": "websocket.close", "code": 1008})
            return
        # Copy scope: never expose the internal translation to the access logger.
        adapted = dict(scope)
        query = dict(parse_qsl(scope["query_string"].decode("utf-8")))
        query["access_token"] = protocols[0]
        adapted["query_string"] = urlencode(query).encode("utf-8")
        queue: asyncio.Queue[Message] = asyncio.Queue()
        disconnected = asyncio.Event()

        async def pump() -> None:
            while True:
                message = await receive()
                await queue.put(message)
                if message["type"] == "websocket.disconnect":
                    disconnected.set()
                    return

        async def accept_protocol(message: Message) -> None:
            if message["type"] == "websocket.close" and disconnected.is_set():
                return
            if message["type"] == "websocket.accept":
                message = {**message, "subprotocol": protocols[0]}
            await send(message)

        reader = asyncio.create_task(pump())
        handler = asyncio.create_task(self.app(adapted, queue.get, accept_protocol))
        closed = asyncio.create_task(disconnected.wait())
        try:
            await asyncio.wait([handler, closed], return_when=asyncio.FIRST_COMPLETED)
            if handler.done():
                await handler
        finally:
            for task in [reader, handler, closed]:
                task.cancel()
            for task in [reader, handler, closed]:
                with suppress(asyncio.CancelledError):
                    await task
