import { unicodeMapping } from './emojione_light';
import Trie from 'substring-trie';
import DOMPurify from 'dompurify';

const trie = new Trie(Object.keys(unicodeMapping));

const emojify = str => {
  let rtn = '';
  for (;;) {
    let match, i = 0;
    while (i < str.length && str[i] !== '<' && !(match = trie.search(str.slice(i)))) {
      i += str.codePointAt(i) < 65536 ? 1 : 2;
    }
    if (i === str.length)
      break;
    else if (str[i] === '<') {
      let tagend = str.indexOf('>', i + 1) + 1;
      if (!tagend)
        break;
      rtn += str.slice(0, tagend);
      str = str.slice(tagend);
    } else {
      const [filename, shortCode] = unicodeMapping[match];
      rtn += str.slice(0, i) + `<img draggable="false" class="emojione" alt="${match}" title=":${shortCode}:" src="${new URL('./emoji/', location.href.split('#')[0]).pathname}${filename}.svg" />`;
      str = str.slice(i + match.length);
    }
  }
  return rtn + str;
};

// Emoji are inserted by scanning raw HTML. Sanitize the result so markup can
// never end up inside an attribute (fixed upstream in 3.5/4.0, #20640).
export default str => DOMPurify.sanitize(emojify(str), { USE_PROFILES: { html: true } });
