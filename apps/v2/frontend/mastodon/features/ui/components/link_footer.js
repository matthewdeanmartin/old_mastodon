import LayoutSwitch from '../../../../../layout-switch';
import ServerLink from '../../../../../server-link';
import { instanceUrl } from '../../../../../navigation';
import React from 'react';
import PropTypes from 'prop-types';
import { FormattedMessage } from 'react-intl';
import { Link } from 'react-router-dom';
import { invitesEnabled, version, repository, source_url } from 'mastodon/initial_state';

const LinkFooter = ({ withHotkeys }) => (
  <div className='getting-started__footer'>
        <LayoutSwitch />
    <ul>
      {invitesEnabled && <li><ServerLink href={instanceUrl('/invites')} target='_blank'><FormattedMessage id='getting_started.invite' defaultMessage='Invite people' /></ServerLink> · </li>}
      {withHotkeys && <li><Link to='/keyboard-shortcuts'><FormattedMessage id='navigation_bar.keyboard_shortcuts' defaultMessage='Hotkeys' /></Link> · </li>}
      <li><ServerLink href={instanceUrl('/auth/edit')}><FormattedMessage id='getting_started.security' defaultMessage='Security' /></ServerLink> · </li>
      <li><ServerLink href={instanceUrl('/about/more')} target='_blank'><FormattedMessage id='navigation_bar.info' defaultMessage='About this server' /></ServerLink> · </li>
      <li><a href='https://joinmastodon.org/apps' target='_blank'><FormattedMessage id='navigation_bar.apps' defaultMessage='Mobile apps' /></a> · </li>
      <li><ServerLink href={instanceUrl('/terms')} target='_blank'><FormattedMessage id='getting_started.terms' defaultMessage='Terms of service' /></ServerLink> · </li>
      <li><ServerLink href={instanceUrl('/settings/applications')} target='_blank'><FormattedMessage id='getting_started.developers' defaultMessage='Developers' /></ServerLink> · </li>
      <li><a href='https://docs.joinmastodon.org' target='_blank'><FormattedMessage id='getting_started.documentation' defaultMessage='Documentation' /></a> · </li>
      <li><a href={instanceUrl('/auth/sign_out')} data-method='delete'><FormattedMessage id='navigation_bar.logout' defaultMessage='Logout' /></a></li>
    </ul>

    <p>
      <FormattedMessage
        id='getting_started.open_source_notice'
        defaultMessage='Mastodon is open source software. You can contribute or report issues on GitHub at {github}.'
        values={{ github: <span><a href={source_url} rel='noopener' target='_blank'>{repository}</a> (v{version})</span> }}
      />
    </p>
  </div>
);

LinkFooter.propTypes = {
  withHotkeys: PropTypes.bool,
};

export default LinkFooter;
