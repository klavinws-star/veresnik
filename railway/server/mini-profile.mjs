import {isShopOrigin} from './shop-origin.mjs';
import {verifyInitData,makeQuote} from './mini-checkout.mjs';
const fail=(status,message)=>Object.assign(Error(message),{status});
const empty=()=>({version:0,favorites:[],items:[]});
const validId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(x);
function selection(v,list){
 if(!v||!Array.isArray(v.favorites)||v.favorites.length>100||!Array.isArray(v.items)||v.items.length>16)throw fail(400,'Проверьте подборку.');
 if(v.favorites.some(x=>!validId(x))||v.items.some(x=>!x||!validId(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99)||new Set(v.items.map(x=>x.id)).size!==v.items.length)throw fail(400,'Некорректный состав.');
 const ids=new Set(list.filter(p=>!p.hidden&&p.id!=='any-idea').map(p=>p.id));
 return {favorites:[...new Set(v.favorites)].filter(x=>ids.has(x)).sort(),items:v.items.filter(x=>ids.has(x.id)).map(({id,qty})=>({id,qty})).sort((a,b)=>a.id.localeCompare(b.id))};
}
const string=(v,n)=>String(v??'').slice(0,n);
function orderView(o){
 return {id:o.id,type:o.type,status:o.status,created:o.created,updated:o.updated,delivered:!!o.delivered,archived:!!o.customerArchived,total:string(o.total,200),agreedPrice:o.agreedPrice??null,dueDate:string(o.dueDate,10),items:(o.items||[]).slice(0,16).map(x=>({id:string(x.id,80),title:string(x.title,150),qty:x.qty,price:string(x.price,100),subtotal:string(x.subtotal,100)})),note:string(o.note,2000),dimensions:string(o.dimensions,300),delivery:o.delivery||'',photos:(o.photos?.length||0)+(o.miniPhotos?.length||0)};
}
export function createMiniProfile({store,token,site,catalog,allow,bot,clock=()=>Date.now()}){
 const response=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}});
 return async(req,{ip}={})=>{
 if(req.method!=='POST')return response({error:'Метод недоступен.'},405);
 if(!isShopOrigin(req,site))return response({error:'Недопустимый источник.'},403);
 try{
 const raw=await req.text();if(raw.length>24000)throw fail(413,'Слишком большой запрос.');let b;try{b=JSON.parse(raw)}catch{throw fail(400,'Некорректный запрос.')}
 const u=verifyInitData(b?.initData,token,clock());if(!allow(u.id,ip))throw fail(429,'Слишком много запросов. Повторите позже.');
 const key='profile/'+u.id;
 const read=()=>store.getWithMetadata(key,{type:'json'});
 if(b.action==='load'||b.action==='save'){
 const list=await catalog();const record=await read(),old=record?.data||empty();
 const state={version:old.version,...selection(old,list)};
 if(b.action==='load')return response({name:u.name,account:u.id,state,master:(await store.get('owner',{type:'json'}))?.id===u.id});
 if(!Number.isSafeInteger(b.version)||b.version<0)throw fail(400,'Некорректная версия.');
 const next=selection(b.state,list);
 if(b.version!==old.version)return response({error:'Подборка изменена на другом устройстве.',state},409);
 if(JSON.stringify(next)===JSON.stringify(selection(old,list)))return response({state});
 const fresh={version:old.version+1,...next};const result=await store.setJSON(key,fresh,record?{onlyIfMatch:record.etag}:{onlyIfNew:true});
 if(!result.modified){const latest=(await read())?.data||empty();return response({error:'Подборка изменена на другом устройстве.',state:{version:latest.version,...selection(latest,list)}},409)}
 return response({state:fresh});
 }
 if(b.action==='orders'){
 const [user,mini,index]=await Promise.all([store.get('user/'+u.id,{type:'json'}),store.get('mini-user-orders/'+u.id,{type:'json'}),store.get('order-index',{type:'json'})]);
 const own=new Set([...(user?.orders||[]),...(mini||[])]);const ordered=(index||[]).filter(id=>own.has(id));const seen=new Set(ordered);const ids=[...new Set([...own].filter(id=>!seen.has(id)).concat(ordered))].reverse();
 const page=Number(b.page??0);if(!Number.isSafeInteger(page)||page<0||page>10000)throw fail(400,'Некорректная страница.');
 const rows=[];for(let i=0;i<ids.length;i+=12){const batch=await Promise.all(ids.slice(i,i+12).map(id=>store.get('order/'+id,{type:'json'})));rows.push(...batch.filter(o=>o&&o.userId===u.id&&!!o.customerArchived===(b.archived===true)))}
 const pages=Math.max(1,Math.ceil(rows.length/8)),p=Math.min(page,pages-1);return response({orders:rows.slice(p*8,p*8+8).map(orderView),page:p,pages});
 }
 if(['cancel','archive','restore'].includes(b.action)){if(typeof b.id!=='string'||! /^[a-f0-9]{16}$/.test(b.id))throw fail(400,'Некорректная заявка.');if(!bot)throw fail(503,'Сервис временно недоступен.');return response({order:orderView(await bot.customerOrderAction(u.id,b.id,b.action))})}
 if(b.action==='reorder'){
 if(typeof b.id!=='string'||! /^[a-f0-9]{16}$/.test(b.id))throw fail(400,'Некорректная заявка.');
 const o=await store.get('order/'+b.id,{type:'json'});if(!o||o.userId!==u.id)throw fail(404,'Заявка недоступна.');
 const list=await catalog(),items=(o.items||[]).filter(x=>validId(x.id)&&Number.isInteger(x.qty)&&x.qty>0&&x.qty<=99&&list.some(p=>p.id===x.id&&!p.hidden&&p.id!=='any-idea')).slice(0,16).map(({id,qty})=>({id,qty}));
 return response({items,removed:(o.items||[]).length-items.length,quote:items.length?makeQuote(list,items):null});
 }
 throw fail(400,'Неизвестное действие.');
 }catch(e){if(e.status)return response({error:e.message},e.status);console.error('mini profile failed');return response({error:'Не удалось загрузить данные. Повторите попытку.'},503)}
 };
}
