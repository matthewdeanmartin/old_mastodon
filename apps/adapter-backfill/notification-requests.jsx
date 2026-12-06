import React from 'react';
import { connect } from 'react-redux';
import { Link } from 'react-router-dom';
import api, { getLinks } from 'mastodon/api';
import Column from 'mastodon/features/ui/components/column';
import ColumnBackButtonSlim from 'mastodon/components/column_back_button_slim';
import { expandNotifications } from 'mastodon/actions/notifications';
import { t } from '../adapter-i18n/intl.mjs';

export class NotificationRequests extends React.PureComponent {
  state = { rows: [], next: '/api/v1/notifications/requests', loading: true, busy: null, error: '' };
  componentDidMount() { this.active = true; this.load(); }
  componentWillUnmount() { this.active = false; }

  load = async () => {
    if (this.pending || !this.state.next) return;
    this.pending = true;
    this.setState({ loading: true, error: '' });
    try {
      const response = await api().get(this.state.next);
      const next = getLinks(response).refs.find(ref => ref.rel === 'next')?.uri;
      if (this.active) this.setState(({ rows }) => ({
        rows: [...new Map([...rows, ...response.data].map(row => [row.id, row])).values()], next, loading: false,
      }));
    } catch (error) {
      if (this.active) this.setState({ loading: false, error: error.message });
    } finally { this.pending = false; }
  };

  decide = async (id, action) => {
    if (this.deciding) return;
    this.deciding = true;
    this.setState({ busy: id, error: '' });
    try {
      await api().post('/api/v1/notifications/requests/' + encodeURIComponent(id) + '/' + action);
      if (this.active) this.setState(({ rows }) => ({ rows: rows.filter(row => row.id !== id) }));
      window.dispatchEvent(new Event('old-mastodon-notification-requests'));
      if (action === 'accept') this.props.dispatch(expandNotifications());
    } catch (error) {
      if (this.active) this.setState({ error: error.message });
    } finally {
      this.deciding = false;
      if (this.active) this.setState({ busy: null });
    }
  };

  render() {
    const { rows, next, loading, busy, error } = this.state;
    return <Column bindToDocument={!this.props.multiColumn} heading={t('old_mastodon.requests.title')} icon='bell'>
      <ColumnBackButtonSlim />
      <div className='scrollable' aria-busy={loading}>
        {rows.map(({ id, account }) => <div key={id} className='account'>
          <div className='account__wrapper'>
            <Link className='account__display-name' to={'/@' + account.acct}>
              <strong>{account.display_name || account.username}</strong> <span>@{account.acct}</span>
            </Link>
            <div className='account__relationship'>
              {['accept','dismiss'].map(action => <button type='button' className='button button-secondary' key={action}
                disabled={busy !== null} onClick={() => this.decide(id, action)}>{t('old_mastodon.requests.' + action)}</button>)}
            </div>
          </div>
        </div>)}
        {error && <p role='alert'>{error}</p>}
        {!rows.length && !next && !loading && !error && <p className='empty-column-indicator' role='status'>{t('old_mastodon.requests.empty')}</p>}
        {next && !loading && <button type='button' className='load-more' onClick={this.load}>{t(error ? 'old_mastodon.requests.retry' : 'old_mastodon.requests.more')}</button>}
        {loading && <p role='status'>{t('old_mastodon.loading')}</p>}
      </div>
    </Column>;
  }
}
export default connect()(NotificationRequests);
