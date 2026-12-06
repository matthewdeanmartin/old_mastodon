import { length } from 'stringz';
import { urlRegex } from './url_regex';

// Count each URL arithmetically so the server's reservation never needs to be
// expanded into a string of that size.
export function characterCount(text, spoiler, reserved) {
  let urls = 0;
  const countable = countableText(text, (_match, _url, prefix) => {
    urls += 1;
    return prefix + 'x';
  });
  return length(spoiler + countable) + urls * (reserved - 1);
}

export function countableText(inputText, urlPlaceholder = '$2xxxxxxxxxxxxxxxxxxxxxxx') {
  return inputText
    .replace(urlRegex, urlPlaceholder)
    .replace(/(^|[^\/\w])@(([a-z0-9_]+)@[a-z0-9\.\-]+[a-z0-9]+)/ig, '$1@$3');
};
