// Loaded before the historical client's entry script, even if its modules are missing.
(() => {
  const split = document.currentScript.hasAttribute('data-split');
  const base = new URL('./', location.href);
  const key = 'old-mastodon:reload-at:' + base.pathname;
  const messages = __RECOVERY_MESSAGES__;
  let label = id => messages['old_mastodon.update.' + id];
  let readCompose;
  let notice;
  let pending = false;

  function hasDraft() {
    const compose = readCompose?.();
    return compose && (['text', 'spoiler_text', 'id', 'in_reply_to', 'quoted_status_id', 'poll',
      'pending_media_attachments', 'is_uploading', 'is_submitting'].some(field => compose.get(field))
      || compose.get('media_attachments')?.size);
  }

  function show(message, manual = false) {
    if (!notice) {
      notice = document.createElement('aside');
      notice.className = 'old-mastodon-update';
      notice.setAttribute('aria-live', 'polite');
      document.body.append(notice);
    }
    notice.replaceChildren(document.createTextNode(label(message)));
    function button(id, action) {
      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = label(id);
      el.onclick = action;
      notice.append(el);
    }
    if (manual) {
      button('reload', () => {
        if (!navigator.onLine) { show('offline', true); return; }
        try { sessionStorage.setItem(key, String(Date.now())); } catch { /* An explicit reload is safe. */ }
        location.reload();
      });
      button('dismiss', () => { notice.remove(); notice = undefined; });
    }
  }

  function pauseReason() {
    if (!navigator.onLine) return 'offline';
    if (hasDraft()) return 'draft';
    try {
      if (Date.now() - Number(sessionStorage.getItem(key)) < 60_000) return 'retry';
    } catch { return 'retry'; }
  }

  function unavailable() {
    if (!document.body) {
      document.addEventListener('DOMContentLoaded', unavailable, { once: true });
      return;
    }
    if (pending) return;
    const reason = pauseReason();
    if (reason) { show(reason, true); return; }
    pending = true;
    show('updating');
    setTimeout(() => {
      pending = false;
      const reason = pauseReason(); // The user may have started typing since the failure.
      if (reason) { show(reason, true); return; }
      try { sessionStorage.setItem(key, String(Date.now())); }
      catch { show('retry', true); return; }
      location.reload();
    }, 400);
  }

  function recover(error) {
    const message = String(error?.message ?? error);
    if (error?.name !== 'ChunkLoadError' && !/error loading dynamically imported module|failed to fetch dynamically imported module|importing a module script failed|loading chunk .* failed|failed to load module script|module script.*MIME type/i.test(message)) return false;
    unavailable();
    return true;
  }

  window.oldMastodonUpdate = {
    recover,
    useClient(translate, getCompose) {
      label = id => translate('old_mastodon.update.' + id);
      readCompose = getCompose;
    },
  };
  window.addEventListener('error', event => {
    const script = event.target;
    if (script instanceof HTMLScriptElement && script.src.startsWith(base.href) &&
        (script.type === 'module' || script.src === new URL('app.js', base).href)) {
      unavailable();
    } else if (split && event.error) {
      recover(event.error);
    }
  }, true);
  if (split) {
    window.addEventListener('unhandledrejection', event => {
      if (recover(event.reason)) event.preventDefault();
    });
    // Let Vite propagate the rejection so the loader can finish its normal cleanup.
    window.addEventListener('vite:preloadError', event => recover(event.payload));
  }
})();
