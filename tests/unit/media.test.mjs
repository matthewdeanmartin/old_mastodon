import { test } from 'node:test';
import assert from 'node:assert/strict';
for (const version of ['v1','v2']) {
const {uploadMedia}=await import(`../../apps/${version}/media.mjs`);

test(`${version} asynchronous uploads retain opaque IDs until processing finishes`, async () => {
  const media = {id:'115999999999999999', url:'https://example.test/media.png'};
  const paths = [];
  const client = {
    post: async (path, data) => {
      assert.equal(path, '/api/v2/media');
      assert.ok(data.get('file') instanceof Blob);
      return {status:202, data:{...media, url:null}};
    },
    get: async path => {
      paths.push(path);
      return paths.length === 1 ? {status:206, data:{...media, url:null}} : {status:200, data:media};
    },
  };
  assert.deepEqual(await uploadMedia(client, new Blob(['image']), () => {}, async () => {}), media);
  assert.deepEqual(paths, Array(2).fill('/api/v1/media/115999999999999999'));
});

test(`${version} processing timeout and server errors reject instead of attaching broken media`, async () => {
  const pending = {status:206, data:{id:'1',url:null}};
  let polls = 0;
  await assert.rejects(uploadMedia({post:async()=>pending, get:async()=>{polls++; return pending;}}, new Blob(), ()=>{}, async()=>{}), /still processing/);
  assert.equal(polls,30);
  await assert.rejects(uploadMedia({post:async()=>{throw new Error('Upload rejected');}},new Blob(),()=>{}), /Upload rejected/);
});

}
