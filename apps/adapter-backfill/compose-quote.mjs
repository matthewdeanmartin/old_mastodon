import { serverFeatures } from './server-features.mjs';
export const CHANGE_QUOTE = 'OLD_MASTODON_CHANGE_QUOTE';
export const CHANGE_QUOTE_POLICY = 'OLD_MASTODON_CHANGE_QUOTE_POLICY';

export function quoteParams(compose) {
  if (compose.get('id') || !serverFeatures().quotes) return {};
  const policy = ['private', 'direct'].includes(compose.get('privacy')) ? 'nobody' :
    compose.get('quote_policy') || serverFeatures().defaultQuotePolicy;
  const target = compose.getIn(['quote_target', 'id']);
  return target ? { quoted_status_id: target, quote_approval_policy: policy } : { quote_approval_policy: policy };
}
