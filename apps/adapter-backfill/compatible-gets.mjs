const flat = '/api/v1/notifications';
const grouped = '/api/v2/notifications';
const missing = new Set();
const optionalLists = new Set([
  '/api/v1/timelines/home', '/api/v1/timelines/public', '/api/v1/conversations',
  '/api/v1/announcements', '/api/v1/trends', '/api/v1/trends/tags',
  '/api/v1/trends/links', '/api/v1/trends/statuses', '/api/v1/custom_emojis',
]);

function isPolledList(path) {
  return optionalLists.has(path) || /^\/api\/v1\/timelines\/(?:list|tag)\/[^/]+$/.test(path);
}

function empty(path) {
  return path === grouped ? { accounts: [], statuses: [], notification_groups: [] } : [];
}

function group(rows) {
  const result = empty(grouped);
  for (const { id, account, status, created_at, group_key, ...fields } of rows) {
    result.accounts.push(account);
    if (status) result.statuses.push(status);
    result.notification_groups.push({
      ...fields, group_key: `ungrouped-${id}`, notifications_count: 1,
      sample_account_ids: [account.id], most_recent_notification_id: id,
      page_min_id: id, page_max_id: id, latest_page_notification_at: created_at,
      ...(status ? { status_id: status.id } : {}),
    });
  }
  return result;
}

function ungroup({ accounts, statuses, notification_groups }) {
  const actors = new Map(accounts.map(account => [account.id, account]));
  const posts = new Map(statuses.map(status => [status.id, status]));
  return notification_groups.map(({ most_recent_notification_id, sample_account_ids,
    latest_page_notification_at, status_id, ...fields }) => ({
    ...fields, id: most_recent_notification_id, account: actors.get(sample_account_ids[0]),
    created_at: latest_page_notification_at, status: posts.get(status_id) ?? null,
  }));
}

// Keep negative capability results for this page lifetime and this origin only.
// Callers supply their native transport, including auth, pagination and cancellation.
export async function compatibleGet(url, read) {
  const path = url.pathname;
  const alternate = path === flat ? grouped : path === grouped ? flat : null;
  if (!alternate && !isPolledList(path)) return read(url);
  for (const candidate of alternate ? [path, alternate] : [path]) {
    const key = url.origin + candidate + (candidate === '/api/v1/timelines/public'
      ? JSON.stringify(['local', 'remote', 'only_media'].map(name => url.searchParams.get(name)))
      : '');
    if (missing.has(key)) continue;
    const target = new URL(url);
    target.pathname = candidate;
    if (candidate !== path) {
      target.searchParams.delete('grouped_types[]');
      if (candidate === grouped) target.searchParams.append('grouped_types[]', '');
    }
    let response;
    try {
      response = await read(target);
    } catch (error) {
      if ((error.response?.status ?? error.status) !== 404) throw error;
      missing.add(key);
      if (candidate === path && alternate) continue;
      throw error;
    }
    if (candidate !== path) {
      const data = typeof response.data === 'string' ? JSON.parse(response.data) : response.data;
      response.data = candidate === flat ? group(data) : ungroup(data);
      const accountId = url.searchParams.get('account_id');
      if (candidate === grouped && accountId) {
        response.data = response.data.filter(row => row.account?.id === accountId);
      }
      // Consumers that follow a Link must keep asking for their native shape.
      if (response.headers?.link) {
        response.headers.link = response.headers.link.replace(/<([^>]+)>/g, (link, href) => {
          const next = new URL(href, target);
          if (next.origin !== target.origin || next.pathname !== candidate) return link;
          next.pathname = path;
          if (accountId) next.searchParams.set('account_id', accountId);
          return '<' + next.href + '>';
        });
      }
    }
    return response;
  }
  return { data: empty(path), headers: {} };
}

// Axios applies the client's normal sanitization and transforms after the adapter.
export function installCompatibleGets(client, getAdapter) {
  client.interceptors.request.use(config => {
    if (config.method !== 'get') return config;
    const url = new URL(config.url, config.baseURL);
    if (url.pathname !== flat && url.pathname !== grouped && !isPolledList(url.pathname)) return config;
    const transport = getAdapter(config.adapter);
    config.adapter = async request => {
      const response = await compatibleGet(new URL(client.getUri(request)), target =>
        transport({ ...request, url: target.href, params: undefined }),
      );
      return {
        status: 200, statusText: 'OK', config: request, ...response,
        data: typeof response.data === 'string' ? response.data : JSON.stringify(response.data),
      };
    };
    return config;
  });
}
