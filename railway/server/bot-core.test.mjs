import assert from 'node:assert/strict';
import {createBot} from './bot-core.mjs';
let records=new Map(),version=0;
const store={async get(k){return structuredClone(records.get(k)?.data??null)},async getWithMetadata(k){return structuredClone(records.get(k)??null)},async setJSON(k,v,o={}){if(o.onlyIfNew&&records.has(k)||o.onlyIfMatch&&records.get(k)?.etag!==o.onlyIfMatch)return {modified:false};records.set(k,{data:structuredClone(v),etag:String(++version)});return {modified:true}}};
let sent=[],failDelivery=false,n=0;
const telegram=async(method,args)=>{if(failDelivery&&String(args.chat_id)==='100')throw Error('test failure');sent.push({method,...args});return {message_id:sent.length}};
const code='test-owner-code-not-production';
const config={store,catalog:async()=>[{id:'rabbit',title:'Заяц',price:2000,purposes:'gift',availability:'order',photos:['rabbit.jpg']},{id:'squirrel',title:'Белка из можжевельника',price:1600,purposes:'gift',photos:['squirrel.jpg','squirrel2.jpg'],description:'Дерево & ручная работа <3',kind:'Фигуры',sizeRows:[{label:'Размер',value:'30 см'}]},{id:'hidden',title:'Скрыто',hidden:true}],telegram,ownerCode:code,site:'https://example.com'};
let bot=createBot(config);
const from=id=>({id,first_name:'Тест',username:'tester_'+id});
const message=(id,text,extra={})=>({update_id:++n,message:{chat:{id,type:'private'},from:from(id),text,...extra}});
const cb=(id,data)=>({update_id:++n,callback_query:{id:'q'+n,from:from(id),message:{chat:{id,type:'private'}},data}});
const say=(id,t,extra)=>bot.handle(message(id,t,extra));
const click=(id,a)=>bot.handle(cb(id,a));
await say(100,'/owner wrong');assert.equal(await store.get('owner'),null);
await say(100,'/owner '+code);assert.equal((await store.get('owner')).id,'100');
await say(300,'/owner '+code);assert.equal((await store.get('owner')).id,'100');
await say(200,'/start');await click(200,'catalog:0');assert(!JSON.stringify(sent.at(-1)).includes('Скрыто'));
await click(200,'pick:rabbit');await say(200,'0');assert.equal((await store.get('user/200')).step,'qty');await say(200,'2');await say(200,'Размер 40 см');await say(200,'Томск');await say(200,'Telegram');
await click(200,'photos');await say(200,'',{photo:[{file_id:'test-photo'}]});await click(200,'preview');
let oid=(await store.get('user/200')).draft.id;const confirm=cb(200,'confirm:'+oid);
await bot.handle(confirm);await bot.handle(confirm);
let o=await store.get('order/'+oid);assert.equal(o.items[0].qty,2);assert.equal(o.delivered,true);assert.equal(o.photosSent,1);
assert.equal(sent.filter(m=>m.chat_id==='100'&&m.method==='sendMessage'&&m.text?.includes('Новая заявка')).length,1);
await click(300,'status:'+oid+':accepted');assert.equal((await store.get('order/'+oid)).status,'new');
await click(100,'status:'+oid+':accepted');await click(100,'status:'+oid+':working');await click(100,'status:'+oid+':done');assert.equal((await store.get('order/'+oid)).status,'done');
await click(200,'orders');assert(sent.at(-1).text.includes('Выполнена'));
await click(200,'custom');await say(200,'Эскиз');assert.equal((await store.get('user/200')).step,'preview');oid=(await store.get('user/200')).draft.id;
failDelivery=true;await click(200,'confirm:'+oid);assert.equal((await store.get('order/'+oid)).delivered,false);assert((await store.get('pending')).includes(oid));
bot=createBot(config);failDelivery=false;await bot.retry();assert.equal((await store.get('order/'+oid)).delivered,true);assert(!(await store.get('pending')).includes(oid));
await click(200,'question');await say(200,'Когда готово?');await click(200,'menu');assert.equal((await store.get('user/200')).draft,null);
console.log('PASS: pairing, hidden items, quantity validation, order, photo, duplicate, owner authorization, status, restart retry, cancellation');

const draftCode='0123456789abcdef0123456789abcdef';await store.setJSON('draft/'+draftCode,{items:[{id:'rabbit',qty:3}],expires:Date.now()+10000});await say(200,'/start order_'+draftCode);assert.equal((await store.get('user/200')).draft.items[0].qty,3);await say(300,'/start order_'+draftCode);assert.equal((await store.get('user/300')).draft,null);assert.equal((await store.get('user/200')).step,'preview');await click(200,'confirm:'+draftCode.slice(0,16));await say(200,'/start order_'+draftCode);assert.equal((await store.get('user/200')).draft,null);assert.equal((await store.get('order/'+draftCode.slice(0,16))).items[0].qty,3);console.log('PASS: website draft claim, ownership and repeat start');

await click(100,'admin:orders');assert(sent.at(-1).reply_markup.inline_keyboard.some(r=>r[0].callback_data.startsWith('admin:view:')));
await click(300,'admin:transfer:confirm');assert.equal((await store.get('owner')).transfer,undefined);
await click(100,'admin:transfer:confirm');
let transfer=sent.at(-1).text.match(/transfer_([a-f0-9]{48})/)[1];
await click(100,'admin:transfer:cancel');await say(300,'/start transfer_'+transfer);assert(sent.at(-1).text.includes('недействительна'));
await click(100,'admin:transfer:confirm');transfer=sent.at(-1).text.match(/transfer_([a-f0-9]{48})/)[1];
await say(300,'/start transfer_'+transfer);assert.equal((await store.get('owner')).id,'100');
await click(300,'claim:'+transfer);assert.equal((await store.get('owner')).id,'300');
await click(200,'claim:'+transfer);assert.equal((await store.get('owner')).id,'300');
await click(100,'status:'+draftCode.slice(0,16)+':accepted');assert.equal((await store.get('order/'+draftCode.slice(0,16))).status,'new');
await click(300,'status:'+draftCode.slice(0,16)+':accepted');assert.equal((await store.get('order/'+draftCode.slice(0,16))).status,'accepted');
await click(300,'admin:orders');assert(sent.at(-1).reply_markup.inline_keyboard.some(r=>r[0].callback_data==='admin:view:'+draftCode.slice(0,16)));
console.log('PASS: owner dashboard, cancellable single-use transfer, revoked permissions, preserved orders');

await say(200,'/menu');await click(200,'categories');await click(200,'browse:gift:0');const card=sent.at(-1);assert.equal(card.method,'sendPhoto');assert.equal(card.photo,'https://example.com/assets/rabbit.jpg');assert(card.caption.includes('<b>2 000 ₽</b>'));assert(card.reply_markup.inline_keyboard[0][0].callback_data==='quick:rabbit');await click(200,'quick:rabbit');let quick=(await store.get('user/200')).draft;assert.equal(quick.items[0].qty,1);assert.equal(quick.contact,'Telegram');assert.equal((await store.get('user/200')).step,'preview');await click(200,'confirm:'+quick.id);assert.equal((await store.get('order/'+quick.id)).delivered,true);await click(200,'quick:rabbit');await click(200,'details');await say(200,'3');await say(200,'Пожелания');await click(200,'skipcity');await click(200,'tgcontact');assert.equal((await store.get('user/200')).step,'preview');assert.equal((await store.get('user/200')).draft.items[0].qty,3);console.log('PASS: visual product card, quick checkout, optional details, category filter, website preview');

await say(200,'/menu');await click(200,'categories');await click(200,'list:all:0');let list=sent.at(-1);assert(list.reply_markup.inline_keyboard.some(r=>r[0].callback_data==='view:squirrel'));assert(!JSON.stringify(list).includes('Скрыто'));await click(200,'search');await say(200,'белку');list=sent.at(-1);assert(list.reply_markup.inline_keyboard.some(r=>r[0].callback_data==='view:squirrel'));assert(!list.reply_markup.inline_keyboard.some(r=>r[0].callback_data==='view:rabbit'));await click(200,'view:squirrel');const squirrel=sent.at(-1);assert.equal(squirrel.method,'sendPhoto');assert.equal(squirrel.parse_mode,'HTML');assert(squirrel.caption.includes('<b>1 600 ₽</b>'));assert(squirrel.caption.includes('&amp;'));assert(squirrel.caption.includes('&lt;3'));assert(squirrel.caption.includes('30 см'));assert.equal(squirrel.reply_markup.inline_keyboard[0][0].style,'success');await click(200,'photo:squirrel:1');assert.equal(sent.at(-1).photo,'https://example.com/assets/squirrel2.jpg');await click(200,'list:search:0');assert(sent.at(-1).reply_markup.inline_keyboard.some(r=>r[0].callback_data==='view:squirrel'));await say(200,'несуществующий товар');assert(sent.at(-1).text.includes('Ничего не найдено'));console.log('PASS: direct list navigation, Russian word search, formatted photo card, multiple photos, safe HTML and return to results');

await say(200,'/start custom');assert.equal((await store.get('user/200')).step,'note');await say(200,'Тест <&>');const confirmation=sent.at(-1);assert.equal(confirmation.parse_mode,'HTML');assert(confirmation.text.includes('&lt;&amp;&gt;'));assert(confirmation.text.includes('<b>Пожелания</b>'));await click(200,'menu');console.log('PASS: custom deep link and formatted order preview');
await say(200,'/menu');assert(sent.at(-1).reply_markup.inline_keyboard.flat().some(b=>b.url==='https://example.com'));await click(200,'list:all:0');assert(sent.at(-1).reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='view:squirrel'&&b.text.startsWith('🐿️')));assert(sent.at(-1).reply_markup.inline_keyboard.flat().some(b=>b.callback_data==='view:rabbit'&&b.text.startsWith('🐇')));console.log('PASS: official website menu link and product-specific emoji');
await say(200,'/start orders');assert(sent.at(-1).text.includes('№'));await say(200,'/start question');assert.equal((await store.get('user/200')).draft.type,'question');assert.equal((await store.get('user/200')).step,'note');await click(200,'menu');console.log('PASS: profile links open real order history and question flow');
