import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createEditorAccess} from '../server/editor-access.mjs';
import {session,publish} from '../server/core.mjs';
const site='https://example.test',token='123456:fixture-token',now=Date.now(),secret='fixture-secret-long-enough-for-password-sessions';
process.env.VERESNIK_SESSION_SECRET=secret;
let owner='100';
const access=createEditorAccess({store:{async get(){return {id:owner}}},token,clock:()=>now});
function signed(id,at=Math.floor(now/1000)){const p=new URLSearchParams({auth_date:String(at),user:JSON.stringify({id,first_name:'Test'})});p.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update([...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('\n')).digest('hex'));return p.toString()}
const req=(init,origin=site,cookie)=>new Request(site+'/api/catalog',{method:'PUT',headers:{origin,...init===undefined?{}:{'x-veresnik-telegram':init},...cookie?{cookie}:{}},body:'{}'});
const valid=signed(100);
assert.equal(await access.authorized(req(valid)),true);
assert.equal(await access.protect(req(valid)),undefined);
assert.equal((await access.protect(req(signed(200)))).status,403);
assert.equal((await access.protect(req('invalid'))).status,403);
assert.equal((await access.protect(req(signed(100,Math.floor(now/1000)-3601)))).status,403);
assert.equal((await access.protect(req(valid,'https://evil.test'))).status,403);
const cookie='veresnik_admin='+session(secret,now);
assert.equal(await access.protect(req(undefined,site,cookie)),undefined);
assert.equal((await access.protect(req('invalid',site,cookie))).status,403);
assert.equal((await access.protect(req(undefined))).status,401);
owner='200';assert.equal((await access.protect(req(valid))).status,403);assert.equal(await access.protect(req(signed(200))),undefined);
// Exercise the shared publisher with an isolated store, including history and concurrent revisions.
const records=new Map();let n=0;
const store={async getWithMetadata(k){return structuredClone(records.get(k)||null)},async setJSON(k,v,o={}){if(o.onlyIfNew&&records.has(k)||o.onlyIfMatch&&records.get(k)?.etag!==o.onlyIfMatch)return {modified:false};records.set(k,{data:structuredClone(v),etag:String(++n)});return {modified:true}}};
const item={id:'fixture',title:'Тестовое изделие',kind:'Панно',price:100,photos:['test.webp'],description:'Тест',purposes:'home'};
const seed={revision:'seed-revision',products:[item]};
const first=await publish(store,seed,[{...item,price:200}],seed.revision);assert.equal(first.catalog.products[0].price,200);assert.equal(records.get('history/seed-revision').data.products[0].price,100);
assert.equal((await publish(store,seed,[item],seed.revision)).conflict,true);
const second=await publish(store,seed,[{...item,hidden:true}],first.catalog.revision);assert.equal(second.catalog.products[0].hidden,true);assert.equal(records.get('history/'+first.catalog.revision).data.products[0].price,200);
console.log('PASS: Telegram owner, revocation, signature, expiry, origin, legacy password session, no unauthorized fallback, shared catalog publication and revision history');

const backup=records.get('history/seed-revision').data;
const restored=await publish(store,seed,backup.products,second.catalog.revision);
assert.equal(restored.catalog.products[0].price,100);assert.equal(restored.catalog.products[0].hidden,false);
assert.equal(records.get('history/'+second.catalog.revision).data.products[0].hidden,true);
console.log('PASS: restore previous catalog snapshot as a new revision, preserving intervening history (isolated store)');
