// Polling fallback is supplied by the original streaming action. Do not put a
// bearer token in a WebSocket URL; authenticated streaming is a later sprint.
export default function createStream(base, token, path, handlers) {
  const timer = setTimeout(() => handlers.disconnected(), 0);
  return { close() { clearTimeout(timer); } };
}
