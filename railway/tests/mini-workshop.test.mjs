import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createBot} from '../server/bot-core.mjs';
import {createMiniWorkshop} from '../server/mini-workshop.mjs';
import {createMiniProfile} from '../server/mini-profile.mjs';
const token='123456:fixture-not-real',site='https://example.test',now=Date.now();
function sign(id){const p=new URLSearchParams({auth_date:String(Math.floor(now/1000)),user:JSON.stringify({id,first_name:'Test'})});p.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update([...p].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>k+'='+v).join('\n')).digest('hex'));return p.toString()}
let etag=0;const records=new Map(),store={async get(k){return structuredClone(records.get(k)?.data??null)},async getWithMetadata(k){return structuredClone(records.get(k)||null)},async setJSON(k,v,o={}){if(o.onlyIfNew&&records.has(k)||o.onlyIfMatch&&records.get(k)?.etag!==o.onlyIfMatch)return {modified:false};records.set(k,{data:structuredClone(v),etag:String(++etag)});return {modified:true}}};
await store.setJSON('owner',{id:'100'});const catalog=async()=>[{id:'squirrel',title:'Белка',price:1600}];let fail=false;const sent=[];
const telegram=async(method,args)=>{if(fail&&String(args.chat_id)==='200')throw Error('offline');sent.push({method,...args});return {message_id:sent.length}};
const bot=createBot({store,catalog,telegram,ownerCode:'fixture-only',site});const oid='a'.repeat(16),photo=Buffer.from([255,216,255,217]);
await store.setJSON('order/'+oid,{id:oid,userId:'200',name:'Тест',username:'test_user',contact:'Telegram',city:'Томск',type:'product',status:'new',created:'2026-12-16',items:[{id:'squirrel',title:'Белка',qty:1,price:'1 600 ₽'}],miniPhotos:[photo.toString('base64')],delivered:true});
await store.setJSON('order-index',[oid]);await store.setJSON('mini-user-orders/200',[oid]);
const api=createMiniWorkshop({store,token,site,bot,allow:()=>true,clock:()=>now,downloadPhoto:async()=>photo});
async function call(action,args={},id=100,auth=sign(id),origin=site){const r=await api(new Request(site+'/api/telegram/workshop',{method:'POST',headers:{origin},body:JSON.stringify({action,initData:auth,...args})}));return {status:r.status,data:r.headers.get('content-type')==='image/jpeg'?Buffer.from(await r.arrayBuffer()):await r.json()}}
assert.equal((await call('list',{},200)).status,403);assert.equal((await call('list',{},100,'invalid')).status,401);assert.equal((await call('list',{},100,sign(100),'https://wrong.test')).status,403);
assert.equal((await call('list',{query:'белка',filter:'new'})).data.orders.length,1);assert.equal((await call('clients')).data.clients[0].id,'200');assert.equal((await call('detail',{id:oid})).data.order.version,0);
assert.equal((await call('photo',{id:oid,index:0},200)).status,403);assert.deepEqual((await call('photo',{id:oid,index:0})).data,photo);assert.equal((await call('photo',{id:oid,index:1})).status,404);
assert.equal((await call('change',{id:oid,version:0,patch:{status:'done'}})).status,409);
const body={id:oid,version:0,patch:{status:'accepted',agreedPrice:1800,dueDate:'2027-01-10',masterNote:'private note'}};
fail=true;const changed=await call('change',body);assert.equal(changed.status,200);assert.equal(changed.data.order.version,1);assert((await store.get('order/'+oid)).customerUpdate);
assert.equal((await call('change',body)).status,409);fail=false;await bot.retry();assert.equal((await store.get('order/'+oid)).customerUpdate,undefined);assert.equal(sent.filter(x=>String(x.chat_id)==='200').length,1);
const writes=await Promise.all([call('change',{id:oid,version:1,patch:{status:'agreed'}}),call('change',{id:oid,version:1,patch:{status:'cancelled'}})]);assert.deepEqual(writes.map(x=>x.status).sort(),[200,409]);
assert.equal((await call('client',{id:'200'})).data.orders.length,1);assert.equal((await call('clientNote',{id:'200',version:0,note:'private client note'})).status,200);assert.equal((await call('clientNote',{id:'200',version:0,note:'stale'})).status,409);
const profile=createMiniProfile({store,token,site,catalog,allow:()=>true,clock:()=>now});const pr=await profile(new Request(site+'/api/telegram/profile',{method:'POST',headers:{origin:site},body:JSON.stringify({action:'orders',initData:sign(200)})}));const p=await pr.json();assert.equal(p.orders[0].agreedPrice,1800);assert.equal(p.orders[0].dueDate,'2027-01-10');assert(!JSON.stringify(p).includes('private'));await store.setJSON('owner',{id:'300'});assert.equal((await call('detail',{id:oid})).status,403);assert.equal((await call('photo',{id:oid,index:0})).status,403);assert.equal((await call('list',{},300)).status,200);
console.log('PASS: owner authorization and transfer, signed identity, filtering, private photo, state transitions, CAS, notification retry, client notes and customer visibility');
