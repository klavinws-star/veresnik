import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import jpeg from 'jpeg-js';
import {verifyInitData,createMiniCheckout,makeQuote} from '../server/mini-checkout.mjs';
import {createBot} from '../server/bot-core.mjs';
const token='123456:fixture-test-only-not-a-real-token',site='https://example.test',now=Date.now();
function sign(id,at=Math.floor(now/1000)){const p=new URLSearchParams({auth_date:String(at),query_id:'fixture',user:JSON.stringify({id,first_name:'Тест',username:'fixture_user'}),signature:'fixture-signature'});const ds=[...p].sort(([a],[b])=>a<b?-1:1).map(([k,v])=>k+'='+v).join('\n');p.set('hash',createHmac('sha256',createHmac('sha256','WebAppData').update(token).digest()).update(ds).digest('hex'));return p.toString()}
const first=sign(200),other=sign(300);
assert.equal(verifyInitData(first,token,now).id,'200');
assert.throws(()=>verifyInitData(first.replace('fixture_user','hacked_user'),token,now));
assert.throws(()=>verifyInitData(sign(200,Math.floor(now/1000)-3601),token,now));
assert.throws(()=>verifyInitData(sign(200,Math.floor(now/1000)+61),token,now));
assert.throws(()=>verifyInitData(first+'&auth_date=1',token,now));
let version=0;const records=new Map();const store={async get(k){return structuredClone(records.get(k)?.data??null)},async getWithMetadata(k){return structuredClone(records.get(k)||null)},async setJSON(k,v,o={}){if(o.onlyIfNew&&records.has(k)||o.onlyIfMatch&&records.get(k)?.etag!==o.onlyIfMatch)return {modified:false};records.set(k,{data:structuredClone(v),etag:String(++version)});return {modified:true}}};
await store.setJSON('owner',{id:'100'});
let products=[{id:'squirrel',title:'Белка',price:1600,availability:'ask',sizeRows:[{value:'35 × 35 см'}]},{id:'range',title:'Панно',price:[1000,2000]},{id:'hidden',title:'Скрыто',hidden:true,price:1},{id:'any-idea',title:'Не изделие'}];
let sent=[],failure=false;const telegram=async(method,args)=>{if(failure&&String(args.chat_id)==='100')throw Error('offline');sent.push({method,...args});return {message_id:sent.length}};
const config={store,catalog:async()=>products,telegram,ownerCode:'fixture-only',site};
let bot=createBot(config);let ready=true;
const makeApi=()=>createMiniCheckout({token,site,catalog:config.catalog,bot,ready:async()=>ready,allow:()=>true,clock:()=>now});
let api=makeApi();
async function call(action,args={},initData=first,origin=site){const r=await api(new Request(site+'/api/telegram/checkout',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({action,initData,...args})}));return {status:r.status,data:await r.json()}}
assert.equal((await call('identity',{},'bad')).status,401);
assert.equal((await call('identity',{},first,'https://evil.test')).status,403);
assert.equal((await call('identity')).data.account,'200');
const items=[{id:'squirrel',qty:2}];
assert.equal((await call('quote',{items:[{id:'hidden',qty:1}]})).status,409);
assert.equal((await call('quote',{items:[{id:'any-idea',qty:1}]})).status,409);
assert.equal((await call('quote',{items:[{id:'squirrel',qty:0}]})).status,400);
const q=(await call('quote',{items})).data;assert.equal(q.total,'3 200 ₽');
assert.equal(makeQuote(products,[{id:'range',qty:2}]).total,'2 000 – 4 000 ₽');
const image=Buffer.from(jpeg.encode({width:8,height:8,data:Buffer.alloc(8*8*4,200)},75).data).toString('base64');
const rid='a'.repeat(32),body={requestId:rid,items,quoteVersion:q.version,consent:true,contact:'',city:'Томск',note:'ТЕСТ',dimensions:'35 см',delivery:'agree',photos:[image]};
assert.equal((await call('submit',{...body,consent:false})).status,400);
assert.equal((await call('submit',{...body,photos:['abcd']})).status,400);
products[0].price=1700;const changed=await call('submit',body);assert.equal(changed.status,409);assert.equal(changed.data.quote.total,'3 400 ₽');assert.equal((await call('status',{requestId:rid})).data.order,null);
products[0].price=1600;failure=true;
const result=await call('submit',body);assert.equal(result.status,200);assert.equal(result.data.order.delivered,false);const id=result.data.order.id;
assert.equal((await store.get('order/'+id)).userId,'200');
assert.equal((await call('status',{requestId:rid},other)).data.order,null);
const dup=await call('submit',body);assert.equal(dup.data.order.id,id);
assert.equal((await call('submit',{...body,note:'different'})).status,409);
assert.equal((await store.get('order-index')).length,1);
bot=createBot(config);api=makeApi();failure=false;await bot.retry();
assert.equal((await call('status',{requestId:rid})).data.order.delivered,true);ready=false;assert.equal((await call('status',{requestId:rid})).data.order.id,id);ready=true;
assert.equal(sent.filter(x=>x.method==='sendPhoto'&&x.chat_id==='100').length,1);
assert(sent.some(x=>x.method==='sendMessage'&&x.text.includes('Размеры')));
await bot.handle({update_id:1,message:{chat:{id:200,type:'private'},from:{id:200,first_name:'Тест'},text:'/start orders'}});
assert(sent.at(-1).text.includes(id));
const concurrent='b'.repeat(32);const two=await Promise.all([call('submit',{...body,requestId:concurrent,photos:[]}),call('submit',{...body,requestId:concurrent,photos:[]})]);
assert(two.every(x=>x.status===200));assert.equal(two[0].data.order.id,two[1].data.order.id);
assert.equal((await store.get('order-index')).length,2);
console.log('PASS: signed Telegram identity, stale/forged/cross-origin rejection, quote, invalid items/photos/consent, price changes, owner delivery retry with photo, user privacy, idempotency and concurrent requests, shared order history');

// Release acceptance: one real server-side order across checkout, workshop and buyer profile.
const {createMiniWorkshop}=await import('../server/mini-workshop.mjs');
const {createMiniProfile}=await import('../server/mini-profile.mjs');
const workshop=createMiniWorkshop({store,token,site,bot,allow:()=>true,clock:()=>now,downloadPhoto:async()=>null});
const profile=createMiniProfile({store,token,site,catalog:config.catalog,allow:()=>true,clock:()=>now});
async function route(handler,action,args={},uid=100){const r=await handler(new Request(site+'/api/test',{method:'POST',headers:{origin:site},body:JSON.stringify({action,initData:sign(uid),...args})}));assert.equal(r.status,200);return r.json()}
const detail=(await route(workshop,'detail',{id})).order;assert.equal(detail.photos,1);assert.equal(detail.items[0].qty,2);
for(const [i,status] of ['accepted','agreed','working','ready','done'].entries()){const updated=(await route(workshop,'change',{id,version:i,patch:{status,...i===0?{agreedPrice:3400,dueDate:'2027-01-10',masterNote:'internal fixture'}:{}}})).order;assert.equal(updated.status,status)}
const history=(await route(profile,'orders',{},200)).orders;const finished=history.find(o=>o.id===id);assert.equal(finished.status,'done');assert.equal(finished.agreedPrice,3400);assert(!JSON.stringify(history).includes('internal fixture'));
products[0].price=1800;const reorder=await route(profile,'reorder',{id},200);assert.equal(reorder.quote.total,'3 600 ₽');assert.equal(finished.total,'3 200 ₽');
console.log('PASS: integrated checkout → owner notification → workshop workflow → customer history → reorder at current price (isolated store, simulated Telegram transport)');
