import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
const versions=process.argv[2] ? [process.argv[2]] : ['v1','v2','v3','v4'];
for (const version of versions) {
  if (!/^v[1-4]$/.test(version)) throw new Error('Expected v1, v2, v3 or v4');
  const original=`upstream/${version}/app/javascript`, working=`apps/${version}/frontend`;
  let identical=0, changed=0, missing=0;
  const walk=path=>readdirSync(path,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(join(path,item.name)):[join(path,item.name)]);
  for (const file of walk(original)) {
    const name=relative(original,file), copy=join(working,name);
    if (!existsSync(copy)) { console.log(`${version} MISSING ${name}`); missing++; }
    else if (readFileSync(file).equals(readFileSync(copy))) identical++;
    else { console.log(`${version} MODIFIED ${name}`); changed++; }
  }
  for (const file of walk(working)) if (!existsSync(join(original,relative(working,file)))) console.log(`${version} ADDED ${relative(working,file)}`);
  console.log(`${version}: ${identical} unchanged, ${changed} modified, ${missing} missing original frontend files`);
  if (missing) process.exitCode=1;
}
