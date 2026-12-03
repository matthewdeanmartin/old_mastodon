// Mastodon 4.3+ servers hold back some notifications (from people you don't
// follow, new accounts...) as "filtered notifications" for you to review. This
// version predates that, so when the server reports some waiting, link to its
// own screen for them. Older servers, or none waiting: nothing is shown.
import React from 'react';
import ServerLink from './server-link';
import { t } from '../adapter-i18n/intl.mjs';

export default class FilteredNotificationsLink extends React.PureComponent {
  state = {count:0};
  componentDidMount() {
    this.mounted = true;
    const session = JSON.parse(sessionStorage.getItem('old-mastodon:v1:session') || 'null');
    if (!session?.token) return;
    fetch(`${session.origin}/api/v2/notifications/policy`, {headers:{Authorization:`Bearer ${session.token}`}, signal:AbortSignal.timeout(20000)})
      .then(response => (response.ok ? response.json() : null))
      .then(policy => {
        const summary = policy?.summary || {};
        const count = Number(summary.pending_notifications_count ?? summary.pending_requests_count);
        if (this.mounted && Number.isFinite(count) && count > 0) this.setState({count});
      })
      .catch(() => {});
  }
  componentWillUnmount() { this.mounted = false; }
  render() {
    if (!this.state.count) return null;
    return <div className="old-mastodon-filtered-notifications"><ServerLink path="/notifications/requests">{t('old_mastodon.notifications.filtered',{count:this.state.count})}</ServerLink></div>;
  }
}
