import { openStream } from './stream-transport';
export default function createStream(base,token,path,handlers) {
  const [channel,query='']=path.split('&');
  let opened=false;
  const close=openStream(base,token,channel,Object.fromEntries(new URLSearchParams(query)),{
    connected() { if (opened) handlers.reconnected(); else handlers.connected(); opened=true; },
    disconnected:handlers.disconnected,
    received:handlers.received,
  });
  return {close};
}
