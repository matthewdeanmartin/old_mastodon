import { t } from '../adapter-i18n/intl.mjs';
import { api } from './api';

// Keep the server ID across processing delays and failed status submissions.
export async function prepareMedia(item, uploads) {
  if (!item.file) return item.id;
  let upload = uploads.get(item.file);
  if (!upload) {
    const body = new FormData();
    body.append('file', item.file);
    body.append('description', item.description);
    const { data } = await api('/api/v2/media', { method: 'POST', body });
    upload = { id: data.id, ready: !!data.url, description: item.description };
    uploads.set(item.file, upload);
  }
  const path = '/api/v1/media/' + encodeURIComponent(upload.id);
  for (let attempt = 0; !upload.ready && attempt < 10; attempt++) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    const { data } = await api(path);
    upload.ready = !!data?.url;
  }
  if (!upload.ready) throw new Error(t('old_mastodon.media.processing'));
  if (upload.description !== item.description) {
    const body = new FormData();
    body.append('description', item.description);
    await api(path, { method: 'PUT', body });
    upload.description = item.description;
  }
  return upload.id;
}

export function acceptsMedia(items, config, maxAttachments) {
  if (items.length > maxAttachments) return false;
  return items.every(({ file, type }) => {
    if (items.length > 1 && (file ? !file.type.startsWith('image/') : type !== 'image')) return false;
    if (!file) return true;
    const limit = file.type.startsWith('image/') ? config.image_size_limit : config.video_size_limit;
    return (!config.supported_mime_types?.length || config.supported_mime_types.includes(file.type)) && (!limit || file.size <= limit);
  });
}
