import { safeUrl } from '../adapter-safety/server-data.mjs';

// The keys here identify optional read endpoints for the current client session.
// A 404 on one account's collection list says nothing about another account.
const missing = new Set();
export const unavailable = path => missing.has(path);

export async function optionalRead(path, read, fallback) {
  if (!missing.has(path)) {
    try {
      return await read();
    } catch (error) {
      if ((error.response?.status ?? error.status) !== 404) throw error;
      missing.add(path);
    }
  }
  return fallback();
}

export function readInstance(read, origin) {
  return optionalRead(origin + '/api/v2/instance', () => read('v2/instance'), async () => {
    const old = await read('v1/instance');
    const configuration = old.configuration ?? {};
    return {
      ...old,
      domain: old.uri ?? new URL(origin).host,
      description: old.short_description || old.description || '',
      thumbnail: { url: safeUrl(old.thumbnail) },
      contact: { email: old.email, account: old.contact_account ?? null },
      usage: { users: { active_month: null } },
      registrations: { enabled: old.registrations === true, approval_required: !!old.approval_required },
      configuration: {
        ...configuration,
        urls: { ...configuration.urls, streaming: origin.replace(/^http/, 'ws') },
        accounts: configuration.accounts ?? {},
        polls: configuration.polls ?? old.poll_limits ?? {},
        media_attachments: configuration.media_attachments ?? {},
        statuses: { max_characters: old.max_toot_chars ?? 500, ...configuration.statuses },
      },
      rules: old.rules ?? [],
      languages: old.languages ?? [],
      icon: [],
      api_versions: { mastodon: 0 },
    };
  });
}
