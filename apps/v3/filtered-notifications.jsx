import React from 'react';
import { Link } from 'react-router-dom';
import { t } from '../adapter-i18n/intl.mjs';

const missingPolicies = new Set();

export default class FilteredNotificationsLink extends React.PureComponent {
  state = {count:0};
  componentDidMount() {
    this.mounted = true;
    window.addEventListener('focus', this.refresh);
    window.addEventListener('old-mastodon-notification-requests', this.refresh);
    this.refresh();
  }
  refresh = () => {
    const revision = this.revision = (this.revision || 0) + 1;
    const session = JSON.parse(sessionStorage.getItem('old-mastodon:v3:session') || 'null');
    if (!session?.token || missingPolicies.has(session.origin)) return;
    fetch(`${session.origin}/api/v2/notifications/policy`, {headers:{Authorization:`Bearer ${session.token}`}, signal:AbortSignal.timeout(20000)})
      .then(response => {
        if (response.status === 404) missingPolicies.add(session.origin);
        return response.ok ? response.json() : null;
      })
      .then(policy => {
        const summary = policy?.summary || {};
        const count = Number(summary.pending_notifications_count ?? summary.pending_requests_count);
        if (this.mounted && revision === this.revision && Number.isFinite(count)) this.setState({count});
      })
      .catch(() => {});
  }
  componentWillUnmount() {
    this.mounted = false;
    window.removeEventListener('focus', this.refresh);
    window.removeEventListener('old-mastodon-notification-requests', this.refresh);
  }
  render() {
    if (!this.state.count) return null;
    return <div className="old-mastodon-filtered-notifications"><Link to="/notifications/requests">{t('old_mastodon.notifications.filtered',{count:this.state.count})}</Link></div>;
  }
}
