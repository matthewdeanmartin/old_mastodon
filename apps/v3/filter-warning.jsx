import React from 'react';
import { FormattedMessage } from 'react-intl';

// Re-importing the same post may replace its Immutable record during a reveal.
export function filterWarningKey(status) {
  return JSON.stringify([status.get('id'), status.get('edited_at'), status.get('filter_titles')]);
}

export function FilterWarning({ titles, onReveal }) {
  return <>
    <FormattedMessage id='status.filtered' defaultMessage='Filtered' />
    {titles && <>: {titles}</>}
    {' '}<button type='button' className='status__content__spoiler-link' onKeyDown={event => {
      if (event.key === 'Enter' || event.key === ' ') event.stopPropagation();
    }} onClick={onReveal}>
      <FormattedMessage id='status.show_more' defaultMessage='Show more' />
    </button>
  </>;
}
