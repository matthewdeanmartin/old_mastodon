import { test } from 'node:test';
import assert from 'node:assert/strict';
import axios from 'axios';
import { installCompatibleGets } from '../../apps/adapter-backfill/compatible-gets.mjs';

const flat = '/api/v1/notifications';
const grouped = '/api/v2/notifications';
const row = { id:'01ABC', created_at:'2026-12-06', type:'mention', account:{id:'02DEF'}, status:{id:'03XYZ'} };

function server(name, serve) {
  const baseURL = 'https://' + name + '.example';
  const requests = [];
  const client = axios.create({baseURL, adapter: async config => {
    const url = new URL(client.getUri(config));
    requests.push(url);
    const data = serve(url);
    if (typeof data === 'number') throw Object.assign(new Error(String(data)), {response:{status:data}});
    return {data:JSON.stringify(data), status:200, config, headers:{link:'<' + url.origin + url.pathname + '?max_id=01ABC>; rel="next"'}};
  }});
  installCompatibleGets(client, axios.getAdapter);
  return {client, requests};
}

test('modern list falls back once, retains filters, pagination and opaque IDs', async () => {
  const {client,requests} = server('legacy', url => url.pathname === flat ? [row] : 404);
  const response = await client.get(grouped, {params:{grouped_types:['mention'],exclude_types:['follow'],since_id:'00XYZ'}});
  assert.deepEqual(response.data.accounts,[row.account]);
  assert.deepEqual(response.data.statuses,[row.status]);
  const [group] = response.data.notification_groups;
  assert.equal(group.group_key,'ungrouped-01ABC');
  assert.equal(group.status_id,row.status.id);
  assert.equal(group.page_min_id,row.id);
  assert.equal(requests[1].searchParams.get('exclude_types[]'),'follow');
  assert.equal(requests[1].searchParams.get('since_id'),'00XYZ');
  assert.equal(requests[1].searchParams.has('grouped_types[]'),false);
  await client.get(response.headers.link.match(/<([^>]+)>/)[1]);
  assert.deepEqual(requests.map(url=>url.pathname),[grouped,flat,flat]);
  assert.equal(requests[2].searchParams.get('max_id'),row.id);
});

test('classic list can read individual entries from a grouped-only server',async()=>{
  const data={accounts:[row.account],statuses:[row.status],notification_groups:[{
    group_key:'ungrouped-01ABC',type:'mention',most_recent_notification_id:row.id,
    latest_page_notification_at:row.created_at,sample_account_ids:[row.account.id],status_id:row.status.id,
  }]};
  const {client,requests}=server('modern',url=>url.pathname===grouped?data:404);
  const result=await client.get(flat);
  assert.equal(result.data[0].id,row.id);
  assert.deepEqual(result.data[0].account,row.account);
  assert.deepEqual(result.data[0].status,row.status);
  assert.equal(requests[1].searchParams.get('grouped_types[]'),'');
  assert.match(result.headers.link,/v1\/notifications/);
  assert.deepEqual((await client.get(grouped)).data,data);
});

test('optional polling retains first 404 and retries temporary errors',async()=>{
  let status=503;
  const {client,requests}=server('optional',()=>status);
  const path='/api/v1/announcements';
  await assert.rejects(client.get(path),/503/);
  status=404;
  await assert.rejects(client.get(path),/404/);
  assert.deepEqual((await client.get(path)).data,[]);
  assert.equal(requests.length,2);
  const other=server('enabled',()=>[row]);
  assert.deepEqual((await other.client.get(path)).data,[row]);
});

test('native Mastodon responses and authorization failures keep their original behavior', async () => {
  const groups = {accounts:[row.account], statuses:[row.status], notification_groups:[]};
  let denied = true;
  const {client, requests} = server('mastodon', url => {
    if (denied) return 403;
    return url.pathname === grouped ? groups : [row];
  });
  await assert.rejects(client.get(grouped), /403/);
  denied = false;
  assert.deepEqual((await client.get(grouped)).data, groups);
  assert.deepEqual((await client.get(flat)).data, [row]);
  assert.deepEqual(requests.map(url => url.pathname), [grouped, grouped, flat]);
});
