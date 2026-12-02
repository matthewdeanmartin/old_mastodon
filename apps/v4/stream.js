import { openStream } from './stream-transport';
import { expandHomeTimeline, expandCommunityTimeline, expandPublicTimeline, expandHashtagTimeline, expandListTimeline } from './frontend/mastodon/actions/timelines';
import { expandNotifications } from './frontend/mastodon/actions/notifications';
import { expandConversations } from './frontend/mastodon/actions/conversations';

// Keep this release's original event handlers; own fallback timers here so
// disconnect/unmount cannot leave the original recursive timers running.
export const connectStream = (channel, params = {}, callbacks) => (dispatch,getState) => {
  const handlers=callbacks(dispatch,getState);
  const session=JSON.parse(sessionStorage.getItem('old-mastodon:v4:session'));
  if (!session.token) return () => {}; // Guests get no live updates.
  let timer;
  const refresh = () => {
    if (channel === 'user') {
      dispatch(expandHomeTimeline());
      dispatch(expandNotifications());
    } else if (channel.startsWith('public:local')) {
      dispatch(expandCommunityTimeline({onlyMedia:channel.endsWith(':media')}));
    } else if (channel.startsWith('public')) {
      dispatch(expandPublicTimeline({onlyMedia:channel.endsWith(':media'),onlyRemote:channel.includes(':remote')}));
    } else if (channel.startsWith('hashtag')) {
      dispatch(expandHashtagTimeline(params.tag,{local:channel.endsWith(':local')}));
    } else if (channel === 'list') {
      dispatch(expandListTimeline(params.list));
    } else if (channel === 'direct') dispatch(expandConversations());
  };
  const close=openStream(session.origin,session.token,channel,params,{
    connected() { clearInterval(timer); timer=null; handlers.onConnect(); refresh(); },
    disconnected() { handlers.onDisconnect(); if (!timer) timer=setInterval(refresh,20000); },
    received:handlers.onReceive,
  });
  return () => {close();clearInterval(timer);handlers.onDisconnect();};
};
