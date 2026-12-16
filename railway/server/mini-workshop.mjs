import {verifyInitData} from './mini-checkout.mjs';
import {statuses,transitions,orderId,checkedText,fail} from './workshop-rules.mjs';
const summary=o=>({id:o.id,userId:o.userId,source:o.source==='whatsapp'?'whatsapp':'telegram',name:o.name,username:o.username,contact:o.contact,city:o.city,type:o.type,status:o.status,created:o.created,updated:o.updated,total:o.total,agreedPrice:o.agreedPrice??null,dueDate:o.dueDate||'',items:(o.items||[]).map(({id,title,qty,price,subtotal})=>({id,title,qty,price,subtotal})),delivered:!!o.delivered,removed:!!o.masterArchived});
const detail=o=>({...summary(o),note:o.note||'',dimensions:o.dimensions||'',delivery:o.delivery||'',masterNote:o.masterNote||'',version:o.workshopVersion||0,photos:(o.photos?.length||0)+(o.miniPhotos?.length||0),next:transitions[o.status]||[]});
const norm=v=>String(v||'').toLowerCase().replaceAll('ё','е').trim();
export function createMiniWorkshop({store,token,site,bot,allow,downloadPhoto,clock=()=>Date.now()}){
 const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
 const get=k=>store.get(k,{type:'json'});
 return async(req,{ip}={})=>{
 if(req.method!=='POST')return response({error:'Метод недоступен.'},405);
 if(req.headers.get('origin')!==site)return response({error:'Недопустимый источник.'},403);
 try{
 const raw=await req.text();if(raw.length>24000)throw fail(413,'Слишком большой запрос.');let b;try{b=JSON.parse(raw)}catch{throw fail(400,'Некорректный запрос.')}
 const u=verifyInitData(b?.initData,token,clock());
 async function owner(){if((await get('owner'))?.id!==u.id)throw fail(403,'Доступ только мастеру.')}
 await owner();if(!allow(u.id,ip))throw fail(429,'Слишком много запросов. Повторите позже.');
 if(b.action==='list'||b.action==='clients'){
 const ids=[...new Set(await get('order-index')||[])].reverse();
 // Bounded read per request; older batches remain accessible.
 const batch=b.batch??0;if(!Number.isSafeInteger(batch)||batch<0||batch>10000)throw fail(400,'Некорректная страница.');
 const size=60,start=batch*size,rows=[];
 for(let i=start;i<Math.min(start+size,ids.length);i+=10)rows.push(...(await Promise.all(ids.slice(i,Math.min(i+10,start+size)).map(id=>get('order/'+id)))).filter(Boolean));
 const q=norm(checkedText(b.query??'',150)),match=o=>!q||norm([o.id,o.name,o.username,o.contact,o.city,...(o.items||[]).map(x=>x.title)].join(' ')).includes(q);
 const filter=b.filter??'all';if(!['all','active','open','closed','trash',...Object.keys(statuses)].includes(filter))throw fail(400,'Неизвестный фильтр.');
 const counts=Object.fromEntries(Object.keys(statuses).map(k=>[k,rows.filter(o=>!o.masterArchived&&o.status===k).length]));
 const common={counts,batch,total:ids.length,more:start+size<ids.length};
 await owner();
 if(b.action==='clients'){const clients=new Map();for(const o of rows){if(o.masterArchived||!/^(?:wa:)?\d{1,20}$/.test(o.userId||'')||!match(o))continue;if(!clients.has(o.userId))clients.set(o.userId,{id:o.userId,source:o.source==='whatsapp'?'whatsapp':'telegram',name:o.name,username:o.username,contact:o.contact,city:o.city,count:0});clients.get(o.userId).count++}return response({...common,clients:[...clients.values()]})}
 return response({...common,orders:rows.filter(o=>match(o)&&(filter==='trash'?o.masterArchived:!o.masterArchived)&&(filter==='trash'||filter==='all'||(filter==='active'?!['done','cancelled','new'].includes(o.status):filter==='open'?!['done','cancelled'].includes(o.status):filter==='closed'?['done','cancelled'].includes(o.status):o.status===filter))).map(summary)})
 }
 if(b.action==='client'||b.action==='clientNote'){
 if(typeof b.id!=='string'||!/^(?:wa:)?\d{1,20}$/.test(b.id))throw fail(400,'Некорректный клиент.');
 const [old,mini,index]=await Promise.all([get('user/'+b.id),get('mini-user-orders/'+b.id),get('order-index')]);
 const own=new Set([...(old?.orders||[]),...(mini||[])]);const ids=[...new Set([...(index||[]).filter(x=>own.has(x)),...own])].reverse();
 const page=b.page??0;if(!Number.isSafeInteger(page)||page<0||page>10000)throw fail(400,'Некорректная страница.');
 const orders=(await Promise.all(ids.slice(page*12,page*12+12).map(id=>get('order/'+id)))).filter(o=>o?.userId===b.id);
 if(!orders.length&&page===0)throw fail(404,'Клиент не найден.');
 const key='workshop-client/'+b.id,record=await store.getWithMetadata(key,{type:'json'}),version=record?.data?.version||0;
 if(b.action==='clientNote'){const note=checkedText(b.note,2000);if(b.version!==version)throw fail(409,'Заметка изменена. Откройте клиента заново.');await owner();const result=await store.setJSON(key,{note,version:version+1},record?{onlyIfMatch:record.etag}:{onlyIfNew:true});if(!result.modified)throw fail(409,'Заметка изменена.');return response({version:version+1,note})}
 await owner();return response({orders:orders.map(summary),note:record?.data?.note||'',version,page,more:(page+1)*12<ids.length})
 }
 if(!orderId(b.id))throw fail(400,'Некорректная заявка.');
 const o=await get('order/'+b.id);if(!o)throw fail(404,'Заявка не найдена.');
 if(b.action==='detail'){await owner();return response({order:detail(o)})}
 if(b.action==='change'){if(!Number.isSafeInteger(b.version)||b.version<0)throw fail(400,'Некорректная версия.');await owner();return response({order:detail(await bot.changeOrder(u.id,b.id,b.patch,b.version))})}
 if(b.action==='photo'){
 const n=b.index;if(!Number.isSafeInteger(n)||n<0||n>20)throw fail(400,'Некорректное фото.');
 const files=o.photos||[],mini=o.miniPhotos||[];let bytes;
 if(n<files.length)bytes=await downloadPhoto(files[n]);else if(n-files.length<mini.length)bytes=Buffer.from(mini[n-files.length],'base64');else throw fail(404,'Фото не найдено.');
 await owner();if(!bytes||bytes.length>5000000||bytes[0]!==255||bytes[1]!==216)throw fail(415,'Фотография недоступна.');
 return new Response(bytes,{headers:{'Content-Type':'image/jpeg','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
 }
 throw fail(400,'Неизвестное действие.');
 }catch(e){if(e.status)return response({error:e.message},e.status);console.error('workshop request failed');return response({error:'Не удалось выполнить запрос. Повторите попытку.'},503)}
 };
}
