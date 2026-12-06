import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { length } from 'stringz';
import { characterCount } from '../v4/frontend/mastodon/features/compose/util/counter';
import { applyServerFeatures, composerLimits } from '../adapter-backfill/server-features.mjs';
import { QUOTE_POLICIES, quotePermission } from '../adapter-backfill/quotes.mjs';
import { t } from '../adapter-i18n/intl.mjs';
import { api } from './api';
import { acceptsMedia, prepareMedia } from './media';
import { PollFields } from './poll';

const Config = createContext(null);
const label = key => t('old_mastodon.compose.' + key);

export function ComposeProvider({ me, children }) {
  const [instance, setInstance] = useState(null);
  const [preferences, setPreferences] = useState(null);
  useEffect(() => {
    if (!me) return;
    let current = true;
    api('/api/v2/instance').then(({ data }) => current && setInstance(data)).catch(() => {});
    api('/api/v1/preferences').then(({ data }) => current && setPreferences(data)).catch(() => {});
    return () => { current = false; };
  }, [me?.id]);
  const features = React.useMemo(() => {
    const { quotes, defaultQuotePolicy } = applyServerFeatures({ instance, preferences, account: me });
    return { me, configuration: instance?.configuration || {}, limits: composerLimits(instance?.configuration), quotes, defaultQuotePolicy };
  }, [me, instance, preferences]);
  return <Config.Provider value={features}>{children}</Config.Provider>;
}

export function PostActions({ status, onUpdated }) {
  const { me, quotes } = useContext(Config);
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  if (!me) return null;
  const permission = quotePermission(status, me.id, quotes || !!status.quote_approval?.current_user);
  const quoted = status.quote;
  const targetId = quoted?.quoted_status?.id || quoted?.quoted_status_id;
  const canRevoke = quoted?.state === 'accepted' && targetId && (quoted.quoted_status?.account?.id || quoted.quoted_account_id) === me.id;
  const edit = status.account.id === me.id && (Object.hasOwn(status, 'edited_at') || status.editable === true);
  async function act(action) {
    setError('');
    setBusy(true);
    try {
      if (action === 'edit') {
        const { data } = await api('/api/v1/statuses/' + encodeURIComponent(status.id) + '/source');
        setDraft({ edit: status, source: data });
      } else if (window.confirm(t('old_mastodon.quote.confirm_remove'))) {
        const { data } = await api('/api/v1/statuses/' + encodeURIComponent(targetId) + '/quotes/' + encodeURIComponent(status.id) + '/revoke', { method: 'POST' });
        onUpdated(data);
      }
    } catch (failure) { setError(failure.message); }
    finally { setBusy(false); }
  }
  if (draft) return <Composer {...draft} onCancel={() => setDraft(null)} onPosted={data => {
    setDraft(null);
    if (draft.edit) onUpdated(data);
    else navigate('/statuses/' + encodeURIComponent(data.id));
  }} />;
  if (!edit && !canRevoke && !['quote', 'request'].includes(permission)) return null;
  return <div className="content shark-post-actions">
    {edit && <button disabled={busy} onClick={() => act('edit')}>{label('edit')}</button>}
    {['quote', 'request'].includes(permission) && <button disabled={busy} onClick={() => setDraft({ target: status })}>
      {t(permission === 'request' ? 'old_mastodon.quote.request' : 'old_mastodon.quote.action')}</button>}
    {canRevoke && <button disabled={busy} onClick={() => act('revoke')}>{t('old_mastodon.quote.remove', { name: status.account.acct })}</button>}
    {error && <p role="alert">{error}</p>}
  </div>;
}

export function Composer({ target, edit, source, onPosted, onCancel }) {
  const { me, configuration, limits, quotes, defaultQuotePolicy } = useContext(Config);
  const [text, setText] = useState(source?.text || '');
  const [spoiler, setSpoiler] = useState(source?.spoiler_text || '');
  const [visibility, setVisibility] = useState(edit?.visibility || me.source?.privacy || 'public');
  const [policy, setPolicy] = useState(null);
  const [poll, setPoll] = useState(null);
  const [duration, setDuration] = useState('');
  const [media, setMedia] = useState(() => (edit?.media_attachments || []).map(item => ({ ...item, description: item.description || '' })));
  const [more, setMore] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState('');
  const uploads = useRef(new WeakMap());
  const lastRequest = useRef({});
  const mediaConfig = configuration.media_attachments || {};
  const options = poll?.options.map(option => option.trim()).filter(Boolean);
  const remaining = limits.maxChars - characterCount(text, spoiler, limits.urlChars);
  const restricted = ['private', 'direct'].includes(visibility);
  const quoting = target || edit?.quote;
  // Mastodon requires the complete poll on PUT. An expired poll or one near
  // its deadline needs an explicit new duration before the server accepts it.
  const pollRemaining = Math.floor((Date.parse(edit?.poll?.expires_at) - Date.now()) / 1000);
  const minimumDuration = configuration.polls?.min_expiration || 300;
  const renewPoll = edit?.poll && !(pollRemaining >= minimumDuration);
  const valid = (!renewPoll || !!duration) && remaining >= 0 && !!(text.trim() || media.length || quoting || poll || edit?.poll)
    && !(target && visibility === 'direct') && (!poll || (options.length >= 2 && options.length <= limits.maxOptions && options.every(option => length(option) <= limits.maxOptionChars)));
  function addFiles(input) {
    const next = [...media, ...Array.from(input.files, file => ({ file, key: crypto.randomUUID(), description: '' }))];
    input.value = '';
    if (!acceptsMedia(next, mediaConfig, limits.maxAttachments)) { setError(label('upload_limit')); return; }
    setError('');
    setMedia(next);
  }
  async function submit(event) {
    event.preventDefault();
    if (posting || !valid) return;
    if (media.some(item => !item.description.trim()) && !window.confirm(t('old_mastodon.media.missing_alt'))) return;
    setPosting(true);
    setError('');
    try {
      const body = { status: text, visibility };
      if (edit) Object.assign(body, { spoiler_text: spoiler, language: edit.language, sensitive: edit.sensitive });
      if (edit?.poll) {
        const original = edit.poll;
        body.poll = { options: original.options.map(option => option.title), multiple: original.multiple,
          hide_totals: source.poll?.hide_totals ?? original.options[0]?.votes_count === null,
          expires_in: duration ? Number(duration) : Math.floor((Date.parse(original.expires_at) - Date.now()) / 1000) };
      }
      if (poll) body.poll = { ...poll, options };
      if (target) body.quoted_status_id = target.id;
      if (!edit && (quotes || target)) body.quote_approval_policy = restricted ? 'nobody' : policy || defaultQuotePolicy;
      if (media.length || edit?.media_attachments?.length) {
        body.media_ids = [];
        for (const item of media) body.media_ids.push(await prepareMedia(item, uploads.current));
        if (edit) body.media_attributes = media.filter(item => item.id).map(({ id, description }) => ({ id, description }));
      }
      const payload = JSON.stringify(body);
      if (lastRequest.current.payload !== payload) lastRequest.current = { payload, key: crypto.randomUUID() };
      const { data } = await api(edit ? '/api/v1/statuses/' + encodeURIComponent(edit.id) : '/api/v1/statuses',
        { method: edit ? 'PUT' : 'POST', body, idempotencyKey: edit ? undefined : lastRequest.current.key });
      lastRequest.current = {};
      setText(''); setMedia([]); setPoll(null); setPolicy(null); setMore(false);
      onPosted(data);
    } catch (failure) { setError(failure.message); }
    finally { setPosting(false); }
  }
  return <form className="simple_form new_status" onSubmit={submit}>
    <fieldset disabled={posting} className="shark-compose-fields">
      {target && <p>{t('old_mastodon.quote.by', { name: target.account.acct })}</p>}
      {error && <p className="error_notification" role="alert">{error}</p>}
      {edit && <label>{label('warning')} <input value={spoiler} onChange={e => setSpoiler(e.target.value)} /></label>}
      <div className="input text required status_text">
        <textarea autoFocus value={text} onChange={e => setText(e.target.value)} placeholder="What are you up to?" aria-label="What are you up to?" />
      </div>
      {(more || remaining < 0) && <output className="hint" aria-label={t('old_mastodon.compose.counter', { currentLength: limits.maxChars - remaining, maxLength: limits.maxChars })}>{remaining}</output>}
      {more && <>
        {!edit && <div className="input"><label>{label('visibility')}{' '}
          <select value={visibility} onChange={e => setVisibility(e.target.value)}>
            {['public', 'unlisted', 'private', 'direct'].map(value => <option key={value} value={value} disabled={!!target && value === 'direct'}>{label(value)}</option>)}
          </select></label></div>}
        {!edit && (quotes || target) && !restricted && <div className="input"><label>{t('old_mastodon.quote.policy')}{' '}
          <select value={policy || defaultQuotePolicy} onChange={e => setPolicy(e.target.value)}>
            {QUOTE_POLICIES.map(value => <option key={value} value={value}>{t('old_mastodon.quote.' + value)}</option>)}
          </select></label></div>}
        {!poll && !edit?.poll && !quoting && media.length < limits.maxAttachments && <div className="input file">
          <label>{label('upload')}
            <input type="file" multiple={limits.maxAttachments - media.length > 1} accept={mediaConfig.supported_mime_types?.join(',') || 'image/*,audio/*,video/*'} onChange={e => addFiles(e.target)} />
          </label></div>}
      </>}
      {target && visibility === 'direct' && <p>{t('old_mastodon.quote.conflict_direct')}</p>}
      {media.map((item, index) => <div className="input" key={item.id || item.key}>
        <label>{item.file?.name || item.type} · {t('old_mastodon.media.add_alt')}
          <input type="text" value={item.description} maxLength={mediaConfig.description_limit || undefined}
            onChange={e => setMedia(media.map((entry, i) => i === index ? { ...entry, description: e.target.value } : entry))} /></label>
        <button type="button" onClick={() => setMedia(media.filter((_, i) => i !== index))}>{label('remove')}</button>
      </div>)}
      {renewPoll && <label>{t('old_mastodon.poll.duration')}{' '}
        <select value={duration} onChange={e => setDuration(e.target.value)}>
          <option value="">—</option>
          {limits.pollDurations.map(seconds => <option value={seconds} key={seconds}>{t('old_mastodon.poll.seconds', { number: seconds })}</option>)}
        </select></label>}
      {poll && <PollFields draft={poll} setDraft={setPoll} limits={limits} />}
      <div className="form-actions">
        <input type="submit" className="btn" value={edit ? label('save') : 'Post update'} disabled={posting || !valid} />
        {more && !edit && !quoting && !media.length && configuration.polls?.max_options >= 2 && <button type="button" aria-expanded={!!poll}
          onClick={() => setPoll(poll ? null : { options: ['', ''], multiple: false, expires_in: limits.defaultPollDuration })}>
          {t(poll ? 'old_mastodon.poll.remove' : 'old_mastodon.poll.add')}</button>}
        {!edit && <button type="button" className="shark-more" aria-expanded={more} onClick={() => setMore(!more)}>{label('more')}</button>}
        {edit && !edit.poll && !quoting && <button type="button" aria-expanded={more} onClick={() => setMore(!more)}>{label('more')}</button>}
        {onCancel && <button type="button" onClick={onCancel}>{label('cancel')}</button>}
      </div>
    </fieldset>
  </form>;
}
