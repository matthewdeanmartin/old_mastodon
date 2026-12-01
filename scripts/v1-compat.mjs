import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { transformSync } from '@babel/core';
import decorators from '@babel/plugin-proposal-decorators';
import properties from '@babel/plugin-transform-class-properties';

// Compilation only. Compatibility edits live in the copied frontend, where
// git diff --no-index can compare them directly with the immutable snapshot.
export function v1Compat() {
  const root = resolve('apps/v1/frontend/mastodon');
  const app = resolve('apps/v1');
  return {name:'v1-original-application', setup(builder) {
    builder.onResolve({filter:/^querystring$/}, () => ({path:resolve('node_modules/querystring-es3/index.js')}));
    builder.onResolve({filter:/^react-router-scroll$/}, () => ({path:`${app}/scroll.jsx`}));
    builder.onResolve({filter:/^mastodon\//}, args => {
      const path = resolve(root, args.path.slice(9));
      return {path:existsSync(path + '.js') ? path + '.js' : resolve(path,'index.js')};
    });
    builder.onLoad({filter:/\.js$/}, args => {
      if (!args.path.startsWith(root)) return;
      const source = readFileSync(args.path,'utf8');
      const transformed = transformSync(source,{filename:args.path,babelrc:false,configFile:false,parserOpts:{plugins:['jsx']},plugins:[[decorators,{legacy:true}],[properties,{loose:true}]]});
      return {contents:transformed.code,loader:'jsx',resolveDir:dirname(args.path)};
    });
  }};
}
