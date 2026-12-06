import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { session } from './api';
import { createPortal } from 'react-dom';
import { t } from '../adapter-i18n/intl.mjs';

const label = key => t('old_mastodon.keys.' + key);
const composer = () => document.querySelector('form.new_status .status_text textarea:not(:disabled)');

const destinations = { h: 'home', n: 'notifications', b: 'bookmarks', f: 'favourites' };
const postLinks = () => Array.from(document.querySelectorAll('.activity-stream > .entry > .entry__container .header__left > a.time'))
  .filter(link => !link.closest('blockquote'));

export default function KeyboardHelp() {
  const dialog = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();
  const signedIn = !!session()?.token;
  const [hasPosts, setHasPosts] = useState(false);
  const [hasComposer, setHasComposer] = useState(false);
  function open() {
    setHasComposer(!!composer());
    setHasPosts(postLinks().length > 0);
    dialog.current.showModal();
  }
  useEffect(() => {
    let prefixUntil = 0;
    function shortcut(event) {
      if (event.defaultPrevented || event.isComposing || event.repeat || event.ctrlKey || event.metaKey || event.altKey || dialog.current.open) return;
      const target = event.target;
      const afterG = performance.now() < prefixUntil;
      prefixUntil = 0;
      if (target.matches('input, textarea, select') || target.isContentEditable) {
        if (event.key === 'Escape' && target === composer()) {
          event.preventDefault();
          target.blur();
        }
        return;
      }
      if (afterG && signedIn && Object.hasOwn(destinations, event.key)) {
        event.preventDefault();
        navigate(event.key === 'h' ? '/' : '/' + destinations[event.key]);
      } else if (signedIn && event.key === 'g') {
        prefixUntil = performance.now() + 1500;
      } else if (event.key === 'j' || event.key === 'k') {
        const links = postLinks();
        if (!links.length) return;
        const entry = target.closest('.entry');
        const index = links.findIndex(link => link.closest('.entry') === entry);
        const next = event.key === 'j' ? Math.min(index + 1, links.length - 1) : index < 0 ? links.length - 1 : Math.max(0, index - 1);
        event.preventDefault();
        links[next].focus();
      } else if (event.key === '?') {
        event.preventDefault();
        open();
      } else if (event.key === 'n' && composer()) {
        event.preventDefault();
        composer().focus();
      }
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  }, [signedIn, navigate, location.key]);
  return <>
    <button type="button" className="shark-help-link" aria-haspopup="dialog" aria-keyshortcuts="?" onClick={open}>{label('heading')}</button>
    {createPortal(<dialog className="shark-keyboard-help" aria-labelledby="shark-keyboard-title" ref={dialog}>
      <div className="panel">
        <h2 className="panel-heading" id="shark-keyboard-title">{label('heading')}</h2>
        <dl>
          <div className="panel-row"><dt><kbd>?</kbd></dt><dd>{label('legend')}</dd></div>
          {hasPosts && <>
            <div className="panel-row"><dt><kbd>J</kbd></dt><dd>{label('down')}</dd></div>
            <div className="panel-row"><dt><kbd>K</kbd></dt><dd>{label('up')}</dd></div>
            <div className="panel-row"><dt><kbd>Enter</kbd></dt><dd>{label('enter')}</dd></div>
          </>}
          {signedIn && Object.entries(destinations).map(([key, name]) => <div className="panel-row" key={key}>
            <dt><kbd>G</kbd> <kbd>{key.toUpperCase()}</kbd></dt>
            <dd>{name === 'home' ? label('home') : t('old_mastodon.stream.' + name)}</dd>
          </div>)}
          {hasComposer && <>
            <div className="panel-row"><dt><kbd>N</kbd></dt><dd>{label('compose')}</dd></div>
            <div className="panel-row"><dt><kbd>{label('esc')}</kbd></dt><dd>{label('unfocus')}</dd></div>
          </>}
          <div className="panel-row"><dt><kbd>{label('esc')}</kbd></dt><dd>{label('close')}</dd></div>
        </dl>
        <form className="dashboard__content__content" method="dialog"><button className="btn" type="submit">{label('close')}</button></form>
      </div>
    </dialog>, document.body)}
  </>;
}
