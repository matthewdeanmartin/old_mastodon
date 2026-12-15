// Entry point for v0, the reconstructed 2016 interface. Sign-in uses the same
// OAuth flow as the other versions; the screen follows the original
// app/views/layouts/auth.html.haml and auth/sessions/new.html.haml.
import { verifyAccount } from '../adapter-auth/verify-account.mjs';
import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App, { Logo } from './app';
import { api, session } from './api';
import { json, restore, signIn, startGuest } from './session';
import { initializeLocale } from './locale';
import AppearanceSelect from './appearance-select';
import { setStaySignedIn, staySignedIn } from '../adapter-auth/signin.mjs';
import { t } from '../adapter-i18n/intl.mjs';
import { defaultServer } from '../hosted/hosted.mjs';

const root = createRoot(document.getElementById('app'));

function SignIn({ error: initialError = '', retryVerification }) {
  const [instance, setInstance] = useState(defaultServer('mastodon.social'));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try { await signIn(instance); } catch (failure) { setBusy(false); setError(failure.message); }
  };
  const browse = () => {
    try { startGuest(instance); location.reload(); } catch (failure) { setError(failure.message); }
  };
  return (
    <main className="container old-mastodon-sign-in">
      <div className="logo-container">
        <h1><Logo dim={200} /><small>Old Mastodon v0 · 2016</small></h1>
      </div>
      <div className="form-container">
        <form onSubmit={submit}>
          <div className="field">
            <label htmlFor="sign-in-server">{t('old_mastodon.sign_in.instance')}</label>
            <input id="sign-in-server" type="text" required value={instance} onChange={event => setInstance(event.target.value)} />
          </div>
          <label className="old-mastodon-push old-mastodon-stay"><input type="checkbox" defaultChecked={staySignedIn()} onChange={e => setStaySignedIn(e.target.checked)} /> {t('old_mastodon.sign_in.stay')}</label>
          <div className="actions"><button type="submit" disabled={busy}>{t('old_mastodon.sign_in.submit')}</button></div>
        </form>
        {error && <p className="error" role="alert">{error}</p>}
      {retryVerification && <button type="button" className="button" onClick={() => location.reload()}>{t('old_mastodon.requests.retry')}</button>}
        <AppearanceSelect experimentalVersion="0.1" />
        <div className="form-footer">
          <a href="#" onClick={event => { event.preventDefault(); browse(); }}>{t('old_mastodon.sign_in.browse')}</a><br />
          <a href="../">{t('old_mastodon.sign_in.choose_version')}</a>
          <p>{t('old_mastodon.sign_in.subtitle', { version: '0.1 (August 2016)' })} {t('old_mastodon.sign_in.password_note')}</p>
        </div>
      </div>
    </main>
  );
}

const showLogin = (error, retryVerification = false) => root.render(<SignIn retryVerification={retryVerification} error={error} />);

async function start(current) {
  let me = null;
  if (current.token) {
    me = await verifyAccount(json, current);
    sessionStorage.setItem('old-mastodon:v0:session', JSON.stringify({ ...current, accountId: me.id }));
  }
  // Guests start on the server's contact (admin) profile: v0 had no public timeline.
  let guestStart = '/@Gargron';
  if (!me) {
    try {
      const { data } = await api('/api/v2/instance');
      if (data.contact?.account?.acct) guestStart = `/@${data.contact.account.acct}`;
    } catch { /* Keep the default. */ }
  }
  document.body.classList.add('v0-app');
  root.render(<App me={me} guestStart={guestStart} />);
}

root.render(<p className="nothing-here">{t('old_mastodon.loading')}</p>);
initializeLocale()
  .then(() => restore())
  .then(current => (current ? start(current) : showLogin()))
  .catch(error => {
  if (!error.retryVerification) sessionStorage.removeItem('old-mastodon:v0:session');
  showLogin(error.message, error.retryVerification);
});
