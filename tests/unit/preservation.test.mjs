import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {join,relative} from 'node:path';

const patches = JSON.parse(readFileSync(new URL('../../ops/frontend-patches.json',import.meta.url),'utf8'));
const walk = path => readdirSync(path,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(join(path,item.name)):[join(path,item.name)]);
for (const version of ['v0','v1','v2','v3','v4','v4.3','v4.7','v5']) {
  test(`${version} retains the full original frontend and documents every modified file`, () => {
    // v0 (2016) had no JavaScript app; its original material is the whole app/ tree.
    const original = version === 'v0' ? 'upstream/v0/app' : `upstream/${version}/app/javascript`;
    const working = ['v4.3','v4.7','v5'].includes(version) ? `apps/${version}/app/javascript` : `apps/${version}/frontend`;
    const names = root => walk(root).map(path=>relative(root,path).replaceAll('\\','/')).sort();
    const files = names(original);
    assert.deepEqual(names(working),files,'Keep additions in explicit version adapters; do not remove upstream files.');
    const changed = files.filter(path=>!readFileSync(join(original,path)).equals(readFileSync(join(working,path))));
    assert.deepEqual(changed,Object.keys(patches[version]).sort(),'Record the reason for each source patch in ops/frontend-patches.json.');
    assert.ok(changed.every(path=>patches[version][path].trim().length>20));
    assert.ok(changed.every(path=>!path.startsWith('styles/')),'Preserve the historical styles; scope host adjustments outside the snapshot.');
  });
}
