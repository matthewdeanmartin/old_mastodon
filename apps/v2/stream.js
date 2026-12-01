import { openStream } from './stream-transport';
import { expandCommunityTimeline, expandPublicTimeline, expandHashtagTimeline, expandListTimeline } from './frontend/mastodon/actions/timelines';
import { expandConversations } from './frontend/mastodon/actions/conversations';

// Preserve v2 callbacks while owning socket lifetime and fallback polling.
export const connectStream = (path, pollingRefresh, callbacks) => (dispatch, getState) => {
  const handlers = callbacks(dispatch,getState);
  const session=JSON.parse(sessionStorage.getItem('old-mastodon:v2:session'));
  let timer;
  const refresh = () => {
    if (pollingRefresh) { pollingRefresh(dispatch,()=>{}); return; }
    const [stream, query=''] = path.split('&');
    const params = new URLSearchParams(query);
    if (stream.startsWith('public:local')) dispatch(expandCommunityTimeline({onlyMedia:stream.endsWith(':media')}));
    else if (stream.startsWith('public')) dispatch(expandPublicTimeline({onlyMedia:stream.endsWith(':media')}));
    else if (stream === 'hashtag') dispatch(expandHashtagTimeline(params.get('tag')));
    else if (stream === 'list') dispatch(expandListTimeline(params.get('list')));
    else if (stream === 'direct') dispatch(expandConversations());
  };
  const [channel, query='']=path.split('&');
  const close=openStream(session.origin,session.token,channel,Object.fromEntries(new URLSearchParams(query)),{
    connected() {clearInterval(timer);timer=null;handlers.onConnect();refresh();},
    disconnected() {handlers.onDisconnect();if (!timer) timer=setInterval(refresh,20000);},
    received:handlers.onReceive,
  });
  return () => {close();clearInterval(timer);handlers.onDisconnect();};
};
