import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, extname } from 'node:path';
import { createRequire } from 'node:module';
import { transformSync } from '@babel/core';
import decorators from '@babel/plugin-proposal-decorators';
import properties from '@babel/plugin-transform-class-properties';
const require = createRequire(import.meta.url);

// Build plumbing only: each version retains its own source, store and adapters.
export function modernCompat(version) {
  const root=resolve(`apps/${version}/frontend/mastodon`);
  const aliases={
    'react-redux':'react-redux-modern', 'redux':'redux-modern',
    'react-redux-loading-bar':'react-redux-loading-bar-modern',
    'stringz':'stringz-modern',
    ...(version==='v2' ? {'react-select':'react-select-v2','emoji-mart':'emoji-mart-v2'} : {
      'immutable':'immutable-v3','detect-passive-events':'detect-passive-events-modern',
      'react-textarea-autosize':'react-textarea-autosize-modern',
    }),
  };
  return {name:`${version}-original-application`,setup(builder) {
    builder.onResolve({filter:/^querystring$/},()=>({path:require.resolve('querystring-es3')}));
    builder.onResolve({filter:/^mastodon\//},args=> {
      const path=resolve(root,args.path.slice(9));
      return {path:existsSync(path+'.js')?path+'.js':extname(path)&&existsSync(path)?path:resolve(path,'index.js')};
    });
    builder.onResolve({filter:/^images\//},args=>({path:resolve(root,'..',args.path)}));
    builder.onResolve({filter:/^(react-redux|redux|react-redux-loading-bar|stringz|react-select|immutable|detect-passive-events|react-textarea-autosize|emoji-mart)(\/|$)/},args=> {
      const key=Object.keys(aliases).find(key=>args.path===key||args.path.startsWith(key+'/'));
      if (key) return {path:require.resolve(aliases[key]+args.path.slice(key.length))};
    });
    builder.onResolve({filter:/^tesseract\.js(-core)?\/.+\.js$/},args=>({path:require.resolve(args.path),namespace:'worker-file'}));
    builder.onLoad({filter:/.*/,namespace:'worker-file'},args=>({contents:readFileSync(args.path),loader:'file'}));
    builder.onLoad({filter:/emoji_compressed\.js$/},args=> {
      // The historical @preval module executes at build time, with its pinned
      // version of emoji-mart. Do not rewrite its compression algorithm.
      const localRequire=createRequire(args.path), module={exports:{}};
      const load=id=>version==='v2' && (id==='emoji-mart'||id.startsWith('emoji-mart/')) ? require('emoji-mart-v2'+id.slice(10)) : localRequire(id);
      new Function('require','module','exports',readFileSync(args.path,'utf8'))(load,module,module.exports);
      return {contents:`module.exports = ${JSON.stringify(module.exports)}`,loader:'js'};
    });
    builder.onLoad({filter:/\.js$/},args=> {
      if (!args.path.startsWith(root)) return;
      const transformed=transformSync(readFileSync(args.path,'utf8'),{filename:args.path,babelrc:false,configFile:false,parserOpts:{plugins:['jsx']},plugins:[[decorators,{legacy:true}],[properties,{loose:true}]]});
      return {contents:transformed.code,loader:'jsx',resolveDir:dirname(args.path)};
    });
  }};
}
