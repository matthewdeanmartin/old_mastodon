import { quoteView } from './quotes.mjs';

// Only accepted targets enter the status store. The parent keeps a reference,
// so status.update and delete events affect every card that quotes the post.
export function prepareQuote(status, depth, importStatus) {
  const quote = status.quote;
  if (!quote) return status;
  const target = quote.quoted_status;
  const id = target?.id || quote.quoted_status_id;
  let reference;
  if (quote.state === 'accepted' && id && (depth || target?.account)) {
    if (!depth && target) importStatus(target, 1);
    reference = { state: 'accepted', quoted_status_id: id, quoted_account_id: target?.account?.id };
  } else {
    const message = quoteView(quote);
    reference = { state: quote.state, message: message.id, values: message.values };
  }
  return { ...status, content: withoutInlineQuote(status.content), quote: reference };
}

export function withoutInlineQuote(content) {
  if (!content?.includes('quote-inline')) return content;
  const template = document.createElement('template');
  template.innerHTML = content;
  template.content.querySelectorAll('.quote-inline').forEach(node => node.remove());
  return template.innerHTML;
}
