import { expandHomeTimeline, expandCommunityTimeline, expandPublicTimeline, expandHashtagTimeline, expandListTimeline } from './frontend/mastodon/actions/timelines';
import { expandNotifications } from './frontend/mastodon/actions/notifications';
import { expandConversations } from './frontend/mastodon/actions/conversations';

// These releases pass stream parameters as an object, not a polling callback.
// Own one interval per subscription; do not also start upstream fallback timers.
export const connectStream = (channel, params = {}) => dispatch => {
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
  const timer=setInterval(refresh,20000);
  window.addEventListener('online',refresh);
  return () => {clearInterval(timer);window.removeEventListener('online',refresh);};
};
