import {readFileSync,readdirSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,relative,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const args=Object.fromEntries(process.argv.slice(2).map(arg=>{
  const match=arg.match(/^--(out|instance|previous|candidate|reference)=(.+)$/);
  if (!match) throw new Error('Use --out=FILE --instance=HTTPS_ORIGIN --previous=FILE --candidate=vN:REF --reference=PATH');
  return [match[1],match[2]];
}));
const hash=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
// Installed dependencies and Yarn state are not source; skip them.
const SKIP=new Set(['node_modules','.yarn']);
const walk=path=>readdirSync(path,{withFileTypes:true}).filter(entry=>!SKIP.has(entry.name)).flatMap(entry=>entry.isDirectory()?walk(join(path,entry.name)):[join(path,entry.name)]).sort();
// v4.3 and v5 keep upstream's app/javascript layout in their own workspaces.
const workingRoot=version=>['v4.3','v4.7','v5'].includes(version) ? `apps/${version}/app/javascript` : `apps/${version}/frontend`;
const git=(...values)=>execFileSync('git',values,{encoding:'utf8',maxBuffer:10*1024*1024}).trim();
const sources=JSON.parse(readFileSync('sources.json','utf8')).versions;
const patches=JSON.parse(readFileSync('ops/frontend-patches.json','utf8'));
const report={schema:1,generated_at:new Date().toISOString(),head:git('rev-parse','HEAD'),dirty:!!git('status','--porcelain'),locks:{},versions:{}};
for(const path of ['package-lock.json','apps/v4.3/yarn.lock','apps/v4.7/yarn.lock','apps/v5/yarn.lock','.github/workflows/actions.lock']) report.locks[path]=hash(path);
for(const [version,source] of Object.entries(sources)) {
  const baseline=version==='v0' ? 'upstream/v0/app' : `upstream/${version}/app/javascript`,working=workingRoot(version);
  const files=walk(baseline).map(file=>relative(baseline,file).replaceAll('\\','/'));
  const modified=[],missing=[];
  for(const file of files) {
    const path=join(working,file);
    if (!existsSync(path)) {missing.push(file);continue;}
    if(hash(join(baseline,file))!==hash(path)) modified.push({path:file,sha256:hash(path),reason:patches[version][file] || null});
  }
  const added=walk(working).map(file=>relative(working,file).replaceAll('\\','/')).filter(file=>!files.includes(file));
  const adapters=Object.fromEntries(readdirSync(`apps/${version}`).filter(file=>/\.(js|jsx)$/.test(file)).sort().map(file=>[file,hash(`apps/${version}/${file}`)]));
  const endpoints=new Set();
  for(const path of walk(`apps/${version}`).filter(path=>/\.(js|jsx)$/.test(path))) {
    for(const match of readFileSync(path,'utf8').matchAll(/\/api\/(?:v\d+|web)\/[a-z_]+(?:\/[a-z_]+)*/g)) endpoints.add(match[0]);
  }
  report.versions[version]={tag:source.tag,commit:source.commit,total:files.length,unchanged:files.length-modified.length-missing.length,modified,missing,added,adapters,endpoint_prefixes:[...endpoints].sort()};
  if(missing.length || added.length || modified.some(item=>!item.reason) || Object.keys(patches[version]).some(path=>!modified.some(item=>item.path===path))) process.exitCode=1;
}
if(args.candidate) {
  const match=args.candidate.match(/^(v[1-4]|v4\.3|v4\.7|v5):([a-zA-Z0-9][a-zA-Z0-9_.\/-]*)$/);
  if(!match) throw new Error('Candidate must be VERSION:REF, for example v4:REF or v5:REF');
  const [,version,ref]=match,reference=args.reference || '../REFERENCE/mastodon';
  const commit=git('-C',reference,'rev-parse','--verify',ref+'^{commit}');
  const base=sources[version].commit;
  report.candidate={version,ref,commit,baseline:base,
    stat:git('-C',reference,'diff','--stat',base,commit,'--','app/javascript','public/emoji','package.json','yarn.lock','LICENSE'),
    files:git('-C',reference,'diff','--name-status',base,commit,'--','app/javascript','package.json','yarn.lock','LICENSE')};
}
if(args.instance) {
  const origin=new URL(args.instance);
  if(origin.username || origin.password || origin.search || origin.hash || origin.pathname!=='/' ||
    !(origin.protocol==='https:' || (origin.protocol==='http:'&&['127.0.0.1','localhost'].includes(origin.hostname)))) throw new Error('Use a credential-free HTTPS instance origin');
  report.instance={origin:origin.origin,probes:{}};
  for(const path of ['/api/v2/instance','/api/v1/instance','/api/v1/instance/rules','/api/v1/custom_emojis']) {
    try {
      const response=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(15000),redirect:'error'});
      const probe={status:response.status};
      if(response.ok) {
        const value=await response.json();
        if(path.endsWith('/instance')) {
          probe.version=value.version;probe.streaming_api=value.urls?.streaming_api || value.configuration?.urls?.streaming;
          probe.configuration=value.configuration;
        } else probe.shape=Array.isArray(value)?'array':typeof value;
      }
      report.instance.probes[path]=probe;
    } catch(error) {report.instance.probes[path]={error:error.name};process.exitCode=1;}
  }
}
if(args.previous) {
  const previous=JSON.parse(readFileSync(args.previous,'utf8'));
  report.changes={versions:[],instance:JSON.stringify(previous.instance)!==JSON.stringify(report.instance),locks:JSON.stringify(previous.locks)!==JSON.stringify(report.locks)};
  for(const version of Object.keys(sources)) if(JSON.stringify(previous.versions[version])!==JSON.stringify(report.versions[version])) report.changes.versions.push(version);
}
const output=args.out || 'artifacts/compatibility.json';
mkdirSync(dirname(output),{recursive:true});writeFileSync(output,JSON.stringify(report,null,2)+'\n');
console.log(`Compatibility report: ${output}`);
for(const [version,value] of Object.entries(report.versions)) console.log(`${version}: ${value.unchanged}/${value.total} unchanged; ${value.modified.length} documented patches; ${value.missing.length} missing`);
if(report.instance) for(const [path,result] of Object.entries(report.instance.probes)) console.log(`${path}: ${result.status || result.error}`);
if(report.changes) console.log('Changes:',JSON.stringify(report.changes));
