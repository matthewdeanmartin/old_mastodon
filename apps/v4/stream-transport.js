import { normalizeResponse } from './api';

let discovery;
async function streamingURL(origin) {
  // /api/v1/instance is deprecated; prefer v2 and keep v1 for older servers.
  const fetchInstance = path => fetch(new URL(path, origin), {signal:AbortSignal.timeout(10000)})
    .then(response => { if (!response.ok) throw new Error('No instance discovery'); return response.json(); });
  if (!discovery) discovery = fetchInstance('/api/v2/instance')
    .then(instance => instance.configuration?.urls?.streaming || Promise.reject(new Error('No v2 streaming URL')))
    .catch(() => fetchInstance('/api/v1/instance').then(instance => instance.urls?.streaming_api || origin))
    .catch(() => origin);
  const url = new URL(await discovery);
  if (url.protocol === 'https:') url.protocol = 'wss:';
  if (url.protocol === 'http:') url.protocol = 'ws:';
  const local = ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash ||
      !(url.protocol === 'wss:' || (url.protocol === 'ws:' && local && new URL(origin).protocol === 'http:'))) {
    throw new Error('Unsafe streaming endpoint');
  }
  url.pathname = '/api/v1/streaming';
  return url;
}

// Independent transport for this historical frontend. Tokens travel in the
// WebSocket protocol header, never URLs. Apply the REST sanitizer to events too.
export function openStream(origin, token, channel, params, handlers) {
  let stopped=false, socket, retry, handshake, failures=0, connected=false, connecting=false;
  const clearHandshake = () => clearTimeout(handshake);
  const disconnected = () => {
    clearHandshake();
    if (stopped) return;
    connected=false;
    handlers.disconnected();
    clearTimeout(retry);
    const delay=Math.min(30000,1000 * 2 ** Math.min(failures++,5));
    retry=setTimeout(connect,delay + Math.random()*delay*0.2);
  };
  async function connect() {
    if (stopped || connecting) return;
    connecting=true;
    try {
      const url=await streamingURL(origin);
      if (stopped) return;
      url.searchParams.set('stream',channel);
      for (const [key,value] of Object.entries(params)) url.searchParams.set(key,value);
      socket=new WebSocket(url.href,token);
      const current=socket;
      handshake=setTimeout(()=>current.close(),10000);
      current.onopen=()=>{
        if (stopped || socket!==current) { current.close(); return; }
        clearHandshake(); failures=0; connected=true; handlers.connected();
      };
      current.onmessage=message=>{
        if (stopped || socket!==current) return;
        let event;
        try {
          event=JSON.parse(message.data);
          if (typeof event.event!=='string' || typeof event.payload!=='string') return;
          if (event.event!=='delete' && event.event!=='announcement.delete' && event.payload) {
            const payload=JSON.parse(event.payload);
            if (['update','status.update','notification'].includes(event.event) &&
                (!payload || !payload.id || !payload.account?.id)) return;
            event.payload=JSON.stringify(normalizeResponse(payload));
          }
        } catch { return; } // One malformed frame must not kill the subscription.
        handlers.received(event);
      };
      current.onerror=()=>current.close();
      current.onclose=()=>{ if (socket===current) disconnected(); };
    } catch { disconnected(); }
    finally {connecting=false;}
  }
  const offline=()=>{ if (socket) socket.close(); };
  const online=()=>{
    if (!connected && (!socket || socket.readyState===WebSocket.CLOSED)) {
      clearTimeout(retry); connect();
    }
  };
  window.addEventListener('offline',offline);
  window.addEventListener('online',online);
  connect();
  return () => {
    stopped=true; clearTimeout(retry); clearHandshake();
    window.removeEventListener('offline',offline);
    window.removeEventListener('online',online);
    if (socket) { socket.onclose=null; socket.close(); }
  };
}
