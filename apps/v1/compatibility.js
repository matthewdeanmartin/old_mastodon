import { instanceUrl } from './navigation';

// Explain newer server features without inventing replacement historical UI.
// Never render a quoted payload: its approval state may prohibit displaying it.
export function withCompatibilityNotice(status) {
  if (!status.account || typeof status.content!=='string' || !status.id || status.pages_compatibility_notice) return status;
  const notices=[];
  if (status.quote) notices.push('This post contains a quote.');
  if (status.poll) notices.push('This post contains a poll.');
  const supported=['image','gifv','video'];
  if (status.media_attachments?.some(media=>!supported.includes(media.type))) notices.push('This post contains unsupported media.');
  if (!notices.length) return status;
  const path='/@'+encodeURIComponent(status.account.acct)+'/'+encodeURIComponent(status.id);
  const href=instanceUrl(path).replaceAll('&','&amp;').replaceAll('"','&quot;');
  return {...status,pages_compatibility_notice:true,
    media_attachments:status.media_attachments?.filter(media=>supported.includes(media.type)),
    content:status.content+'<p>'+notices.join(' ')+' <a href="'+href+'" target="_blank" rel="noopener noreferrer">Visit your server for that</a></p>'};
}

let retryAt=0;
function rateLimitError(seconds,config) {
  const message=`Your server is rate limiting requests. Try again in ${seconds} seconds; your draft has been kept.`;
  return Object.assign(new Error(message),{config,rateLimitLocal:true,response:{status:429,data:{error:message},headers:{}}});
}
export function respectRateLimit(config) {
  if (Date.now()<retryAt) throw rateLimitError(Math.ceil((retryAt-Date.now())/1000),config);
  return config;
}
export function rememberRateLimit(error) {
  if (error.rateLimitLocal || error.response?.status!==429) return Promise.reject(error);
  const value=error.response.headers['retry-after'];
  const seconds=Number(value);
  const until=value && Number.isFinite(seconds) ? Date.now()+Math.max(1,seconds)*1000 : Date.parse(value);
  retryAt=Number.isFinite(until) ? Math.max(Date.now()+1000,until) : Date.now()+60000;
  return Promise.reject(rateLimitError(Math.ceil((retryAt-Date.now())/1000),error.config));
}
