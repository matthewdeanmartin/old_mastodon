import { expandCommunityTimeline, expandPublicTimeline, expandHashtagTimeline, expandListTimeline } from './frontend/mastodon/actions/timelines';
import { expandConversations } from './frontend/mastodon/actions/conversations';

// Use the original Redux actions while authenticated WebSocket support is ported.
export const connectStream = (path, pollingRefresh, callbacks) => (dispatch, getState) => {
  const handlers = callbacks(dispatch,getState);
  handlers.onDisconnect();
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
  const timer=setInterval(refresh,20000);
  window.addEventListener('online',refresh);
  return () => {clearInterval(timer);window.removeEventListener('online',refresh);};
};
