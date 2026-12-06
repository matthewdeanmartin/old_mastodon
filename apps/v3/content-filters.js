import { List, fromJS } from 'immutable';

// undefined means this server (or cached post) only supports v1 client-side
// filters. An empty v2 result is authoritative, even if a v1 keyword matches.
export function matchingFilters(results, context, now = Date.now()) {
  if (Array.isArray(results)) results = fromJS(results);
  if (!List.isList(results)) return undefined;
  return results.map(result => result.get('filter')).filter(filter =>
    filter?.get('context')?.includes(context) &&
    (!filter.get('expires_at') || Date.parse(filter.get('expires_at')) > now)
  );
}

export const hidesPost = filters => filters?.some(filter => filter.get('filter_action') === 'hide');
