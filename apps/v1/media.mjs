import { t } from '../adapter-i18n/intl.mjs';
// Keep the historical upload UI; adapt only the current asynchronous API.
export async function uploadMedia(client, file, onUploadProgress, wait = ms => new Promise(resolve => setTimeout(resolve, ms))) {
  const data = new FormData();
  data.append('file', file);
  let response = await client.post('/api/v2/media', data, { onUploadProgress });
  const id = response.data.id;
  for (let attempt = 0; attempt <= 30; attempt++) {
    if (response.status === 200 && response.data.url) return response.data;
    if (attempt === 30) break;
    await wait(1000);
    response = await client.get(`/api/v1/media/${encodeURIComponent(id)}`);
  }
  throw new Error(t('old_mastodon.media.processing'));
}
