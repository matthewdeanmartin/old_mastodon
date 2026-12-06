// The post being quoted in the composer, and who may quote the new post. Kept
// beside the historical compose store rather than inside it, so the original
// reducers stay as they were; the original submit action reads quoteParams().
import { serverFeatures } from './server-features.mjs';
import { QUOTE_POLICIES } from './quotes.mjs';

let quote = null;
let policy = null;
const listeners = new Set();
const emit = () => { for (const listener of listeners) listener(); };

export const quotedPost = () => quote;
export const quotePolicy = () => policy ?? serverFeatures().defaultQuotePolicy;

export function subscribeComposeQuote(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// `status`: the post to quote (Immutable map or plain object).
export function startQuote(status) {
  const value = typeof status?.toJS === 'function' ? status.toJS() : status;
  if (!value?.id) return;
  quote = { id: String(value.id), acct: value.account?.acct || '', display_name: value.account?.display_name || value.account?.username || '', avatar: value.account?.avatar_static || value.account?.avatar || '', content: value.contentHtml || value.content || '', spoiler_text: value.spoiler_text || '' };
  emit();
}

export function cancelQuote() {
  if (!quote) return;
  quote = null;
  emit();
}

export function setQuotePolicy(value) {
  if (!QUOTE_POLICIES.includes(value)) return;
  policy = value;
  emit();
}

// Extra fields for POST /api/v1/statuses. Nothing when the server has no quote
// posts, and no quote when editing (servers don't allow adding one).
export function quoteParams({ visibility, editing = false } = {}) {
  if (!serverFeatures().quotes || editing) return {};
  const params = { quote_approval_policy: ['private', 'direct'].includes(visibility) ? 'nobody' : quotePolicy() };
  if (quote) params.quoted_status_id = quote.id;
  return params;
}

// After a successful post the quote is done with; the policy choice stays.
export const quoteSubmitted = () => cancelQuote();
