import React, { useId, useState } from 'react';
import { api, session } from './api';
import { t } from '../adapter-i18n/intl.mjs';

export function Poll({ poll: initial }) {
  const group = useId();
  const [updated, setUpdated] = useState(null);
  const [choices, setChoices] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const poll = updated?.initial === initial ? updated.data : initial;
  const closed = poll.expired || Date.parse(poll.expires_at) <= Date.now();
  const canVote = !!session()?.token && !closed && !poll.voted;
  const vote = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await api('/api/v1/polls/' + encodeURIComponent(poll.id) + '/votes', { method: 'POST', body: { choices } });
      setUpdated({ initial, data });
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  };
  return <div className="content shark-poll">
    {poll.options.map((option, index) => <div key={index}>
      {canVote ? <label><input name={group} type={poll.multiple ? 'checkbox' : 'radio'} disabled={busy} checked={choices.includes(index)}
        onChange={event => setChoices(poll.multiple ? (event.target.checked ? [...choices, index] : choices.filter(choice => choice !== index)) : [index])} /> {option.title}</label> :
        <>{option.title}{option.votes_count != null && <> · {t('old_mastodon.poll.votes', { votes: option.votes_count })}</>}</>}
    </div>)}
    {canVote && <button type="button" disabled={busy || !choices.length} onClick={vote}>{t('old_mastodon.poll.vote')}</button>}
    {closed && <span>{t('old_mastodon.poll.closed')}</span>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function PollFields({ draft, setDraft, limits }) {
  const change = fields => setDraft({ ...draft, ...fields });
  const options = [...draft.options];
  if (options.length < limits.maxOptions && options.at(-1)?.trim()) options.push('');
  return <fieldset className="input shark-poll-fields">
    {options.map((option, index) => {
      const label = t('old_mastodon.poll.option', { number: index + 1 });
      return <input key={index} type="text" aria-label={label} placeholder={label} value={option} onChange={event => {
        options[index] = event.target.value;
        change({ options });
      }} />;
    })}
    <label><input type="checkbox" checked={draft.multiple} onChange={event => change({ multiple: event.target.checked })} /> {t('old_mastodon.poll.multiple')}</label>
    <label>{t('old_mastodon.poll.duration')}{' '}
      <select value={draft.expires_in} onChange={event => change({ expires_in: Number(event.target.value) })}>
        {limits.pollDurations.map(seconds => {
          const [unit, scale] = seconds % 86400 === 0 ? ['days', 86400] : seconds % 3600 === 0 ? ['hours', 3600] : seconds % 60 === 0 ? ['minutes', 60] : ['seconds', 1];
          return <option key={seconds} value={seconds}>{t('old_mastodon.poll.' + unit, { number: seconds / scale })}</option>;
        })}
      </select>
    </label>
  </fieldset>;
}
