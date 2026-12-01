import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import {build} from 'esbuild';

const require=createRequire(import.meta.url);
for(const version of ['v1','v2','v3','v4']) {
  const constants={};
  const immutable=require(['v3','v4'].includes(version)?'immutable-v3':'immutable');
  const compiled=await build({entryPoints:[`apps/${version}/frontend/mastodon/reducers/status_lists.js`],
    bundle:true,write:false,format:'cjs',platform:'node',plugins:[{
      name:'action-constants-only',setup(builder) {
        // Isolate the actual reducer from action modules' browser side effects.
        // Read their actual constant values rather than duplicating event names.
        builder.onResolve({filter:/^\.\.\/actions\//},args=>({path:resolve(dirname(args.importer),args.path+'.js'),namespace:'constants'}));
        builder.onLoad({filter:/.*/,namespace:'constants'},args=>{
          const exports=[...readFileSync(args.path,'utf8').matchAll(/export const (\w+)\s*=\s*['"]([^'"]+)['"]/g)];
          for(const [,key,value] of exports) constants[key]=value;
          return {contents:exports.map(([,key,value])=>`export const ${key}=${JSON.stringify(value)};`).join('\n')};
        });
        builder.onResolve({filter:/^immutable$/},()=>({path:require.resolve(['v3','v4'].includes(version)?'immutable-v3':'immutable')}));
      },
    }]});
  const module={exports:{}};
  new Function('module','exports','require',compiled.outputFiles[0].text)(module,module.exports,require);
  const reducer=module.exports.default;
  test(`${version} a delayed successful write cannot duplicate a fetched list item`,()=>{
    const id='115999999999999999',status=immutable.fromJS({id});
    const cases=[['favourites','FAVOURITED_STATUSES_FETCH_SUCCESS','FAVOURITE_SUCCESS'],['pins','PINNED_STATUSES_FETCH_SUCCESS','PIN_SUCCESS']];
    if(constants.BOOKMARK_SUCCESS) cases.push(['bookmarks','BOOKMARKED_STATUSES_FETCH_SUCCESS','BOOKMARK_SUCCESS']);
    for(const [list,fetch,success] of cases) {
      // The server mutation is already visible to GET, while POST's response is
      // still in flight. This order reproduced the Linux Pages failure.
      let state=reducer(undefined,{type:constants[fetch],statuses:[{id}],next:null});
      state=reducer(state,{type:constants[success],status});
      assert.deepEqual(state.getIn([list,'items']).toArray(),[id],list);
      state=reducer(state,{type:constants[success],status});
      assert.deepEqual(state.getIn([list,'items']).toArray(),[id],list+' repeated acknowledgement');
    }
  });
}
