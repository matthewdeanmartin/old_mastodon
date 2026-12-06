// Mastodon's web app links to some pages its own server renders (settings,
// sign-out, admin, OAuth). In-app links use hash routes ("#/home"), so any link
// whose href is a site-root path ("/settings/...") belongs to the server. Send
// those to the signed-in server instead of this static site.
import { instanceUrl, serverHint } from './navigation';

const isServerPath=href=>typeof href==='string' && href.startsWith('/') && !href.startsWith('//');

function retarget(anchor) {
  const href=anchor.getAttribute('href');
  if(!isServerPath(href) || href.startsWith(location.pathname)) return;
  // "Open in advanced web interface" links to /deck plus the page path. Here the
  // page is a hash route; reload it as #/deck/... so multi-column mode applies,
  // as a full page load did on the server.
  if(href.startsWith('/deck')) {
    const route=location.hash.slice(1).split('?')[0] || '/';
    anchor.setAttribute('href',location.pathname+location.search+'#/deck'+(route==='/' ? '' : route));
    anchor.removeAttribute('target');
    anchor.addEventListener('click',event=>{
      if(event.button!==0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      location.assign(anchor.href);
      location.reload();
    });
    return;
  }
  // Signed-out "Log in" buttons lead to this site's own sign-in screen.
  if(href.startsWith('/auth/sign_in')) {
    anchor.setAttribute('href',location.pathname+'?sign_in');
    anchor.removeAttribute('target');
    return;
  }
  anchor.setAttribute('href',instanceUrl(href));
  anchor.setAttribute('target','_blank');
  anchor.setAttribute('rel','noopener noreferrer');
  if(!anchor.title) anchor.title=serverHint();
}

export function startServerLinks(root=document) {
  root.querySelectorAll('a[href^="/"]').forEach(retarget);
  new MutationObserver(records=>{
    for(const record of records) {
      if(record.type==='attributes') {retarget(record.target);continue;}
      for(const node of record.addedNodes) {
        if(node.nodeType!==1) continue;
        if(node.matches('a[href^="/"]')) retarget(node);
        node.querySelectorAll?.('a[href^="/"]').forEach(retarget);
      }
    }
  }).observe(root.documentElement || root,{subtree:true,childList:true,attributes:true,attributeFilter:['href']});
  // Catch a click that lands before the observer has run.
  document.addEventListener('click',event=>{
    const anchor=event.target instanceof Element ? event.target.closest('a[href]') : null;
    if(anchor && isServerPath(anchor.getAttribute('href'))) retarget(anchor);
  },true);
}
