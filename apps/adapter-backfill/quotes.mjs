// Quote posts (Mastodon 4.5) for releases that predate them: what a quote may
// show, and whether the signed-in account may quote a post. The data may be
// plain API objects or the Immutable maps the 2022 stores keep.
// https://docs.joinmastodon.org/entities/Quote/
export const QUOTE_POLICIES = ['public', 'followers', 'nobody'];

const get = (value, key) => (value == null ? undefined : typeof value.get === 'function' ? value.get(key) : value[key]);
export const getIn = (value, path) => path.reduce(get, value);
const list = value => (value == null ? [] : typeof value.toArray === 'function' ? value.toArray() : Array.isArray(value) ? value : []);

// The reader's own filters, as the server applied them to the quoted post.
// Returns 'hide', 'warn' or null.
export function filterAction(status) {
  const actions = list(get(status, 'filtered')).map(result => getIn(result, ['filter', 'filter_action']));
  if (actions.includes('hide')) return 'hide';
  return actions.length ? 'warn' : null;
}

export const filterTitles = status => list(get(status, 'filtered')).map(result => getIn(result, ['filter', 'title'])).filter(Boolean);

// What to show for a post's `quote`:
//   { kind: 'post', status }                 the quoted post may be shown
//   { kind: 'message', id, values, status? } a short placeholder instead
// The quoted body is shown only for an accepted quote. Every other state, and
// anything unexpected, gets a placeholder and never the quoted content.
export function quoteView(quote) {
  if (!quote) return null;
  const state = get(quote, 'state');
  const quoted = get(quote, 'quoted_status');
  const acct = getIn(quoted, ['account', 'acct']);
  switch (state) {
  case 'accepted':
    if (!quoted || !get(quoted, 'id')) return { kind: 'message', id: 'old_mastodon.quote.unavailable' };
    if (filterAction(quoted) === 'hide') return { kind: 'message', id: 'old_mastodon.quote.filtered' };
    return { kind: 'post', status: quoted, filtered: filterAction(quoted) === 'warn' };
  case 'pending':
    return { kind: 'message', id: 'old_mastodon.quote.pending' };
  case 'revoked':
    return { kind: 'message', id: 'old_mastodon.quote.revoked' };
  case 'blocked_account':
    return acct ? { kind: 'message', id: 'old_mastodon.quote.blocked_account', values: { name: acct } } : { kind: 'message', id: 'old_mastodon.quote.unavailable' };
  case 'muted_account':
    return acct ? { kind: 'message', id: 'old_mastodon.quote.muted_account', values: { name: acct } } : { kind: 'message', id: 'old_mastodon.quote.unavailable' };
  case 'blocked_domain': {
    const domain = acct?.includes('@') ? acct.split('@').pop() : null;
    return domain ? { kind: 'message', id: 'old_mastodon.quote.blocked_domain', values: { domain } } : { kind: 'message', id: 'old_mastodon.quote.unavailable' };
  }
  default: // rejected, deleted, unauthorized and states added later
    return { kind: 'message', id: 'old_mastodon.quote.unavailable' };
  }
}

// Whether the signed-in account may quote `status` ('quote', 'request' when the
// author reviews quotes, 'denied'), or null when the server has no quote posts.
export function quotePermission(status, me, supported) {
  if (!supported || !status) return null;
  if (['private', 'direct'].includes(get(status, 'visibility'))) return 'denied';
  const current = getIn(status, ['quote_approval', 'current_user']);
  if (current === 'automatic') return 'quote';
  if (current === 'manual') return 'request';
  if (current === 'denied') return 'denied';
  if (getIn(status, ['account', 'id']) === me) return 'quote';
  // Without quote_approval, the post's own policy is the best guide; the server
  // has the final say when the post is published.
  return get(status, 'quote_approval_policy') === 'nobody' ? 'denied' : 'quote';
}

// Whether `status` quotes a post written by `me`, so its author may remove it.
export const quotesMine = (status, me) => get(get(status, 'quote'), 'state') === 'accepted' && getIn(status, ['quote', 'quoted_status', 'account', 'id']) === me;
