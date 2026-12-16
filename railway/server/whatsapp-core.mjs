import {createHash,createHmac,timingSafeEqual,randomBytes} from 'node:crypto';
import search from '../public/catalog-search.js';
import {makeQuote} from './mini-checkout.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const clean=(v,n=1000)=>String(v??'').trim().slice(0,n);
const phone=v=>/^\d{7,15}$/.test(v||'');
const opts={type:'json'};
const response=(s,status=200)=>new Response(s,{status,headers:{'Cache-Control':'no-store'}});
export function verifySignature(bytes,signature,secret){
 return !!secret&&/^sha256=[a-f0-9]{64}$/.test(signature||'')&&timingSafeEqual(Buffer.from(signature.slice(7),'hex'),createHmac('sha256',secret).update(bytes).digest());
}
const menu='🌿 *Вересник* — мастерская изделий из можжевельника.\n\nДобро пожаловать! Напишите название изделия или выберите:\n1 — Каталог\n2 — Поиск\n3 — Индивидуальный заказ\n4 — Вопрос мастеру\n5 — Подборка\n6 — Мои заявки\n\nСтоимость и сроки согласует мастер.';
const statusNames={new:'Получена',accepted:'Обсуждение',agreed:'Согласована',working:'Изготовление',ready:'Готова',done:'Завершена',cancelled:'Отменена'};
export function createWhatsApp({store,catalog,bot,site,number,phoneId,secret,verifyToken,send,downloadPhoto,ready=async()=>true,clock=()=>Date.now()}){
 const get=k=>store.get(k,opts),save=(k,v,o)=>store.setJSON(k,v,o);
 const locks=new Map(),rates=new Map();
 const valid=()=>phone(number)&&/^\d+$/.test(phoneId||'')&&!!secret&&!!verifyToken&&!!bot;
 const visible=async()=>(await catalog()).filter(p=>!p.hidden&&p.id!=='any-idea');
 const reply=(to,body)=>send(to,{type:'text',text:{body,preview_url:false}});
 const buttons=(to,body,actions)=>send(to,{type:'interactive',interactive:{type:'button',body:{text:body},action:{buttons:actions.map(([id,title])=>({type:'reply',reply:{id,title}}))}}});
 const quote=async(s)=>s.items.length?makeQuote(await catalog(),s.items):{lines:[],total:'По согласованию',version:'custom'};
 const fresh=(id,type='product')=>({id:hash(id).slice(0,32),type,items:[],note:'',photos:[],step:'menu'});
 async function preview(to,s){
  let q;try{q=await quote(s)}catch{s.step='menu';s.quoteVersion='';return reply(to,'Некоторые изделия больше недоступны. Напишите «отмена» и соберите новую подборку.')}
  s.quoteVersion=q.version;s.step='preview';
  s.review=hash(JSON.stringify([q.version,s.note,s.photos,s.name,s.type])).slice(0,16);
  await reply(to,['🌿 *Проверьте заявку*',...q.lines.map(x=>x.title+' × '+x.qty+' · '+x.price),s.note?'Пожелания: '+s.note:'',s.photos.length?'Фото: '+s.photos.length:'','Предварительно: '+q.total].filter(Boolean).join('\n'));
  return buttons(to,'Подтверждая, вы разрешаете передать мастеру имя, номер, текст и приложенные фотографии.',[['confirm:'+s.id+':'+s.review,'Подтвердить'],['edit','Добавить детали'],['cancel','Отмена']]);
 }
 async function listing(to,s,query='',page=0){
  const all=await visible(),rows=query?search.search(all,query):all.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
  s.query=query;s.page=Math.max(0,Math.min(page,Math.ceil(rows.length/8)-1));s.step='browse';
  const slice=rows.slice(s.page*8,s.page*8+8);
  if(!slice.length)return reply(to,'Ничего не найдено. Напишите другое название или «меню».');
  const rs=slice.map(p=>({id:'view:'+p.id,title:p.title.slice(0,24),description:makeQuote(all,[{id:p.id,qty:1}]).lines[0].price.slice(0,72)}));
  if((s.page+1)*8<rows.length)rs.push({id:'next',title:'Следующая страница'});
  if(s.page>0)rs.push({id:'prev',title:'Предыдущая страница'});
  return send(to,{type:'interactive',interactive:{type:'list',body:{text:'🌿 '+(query?'Поиск: '+query:'Каталог мастерской')+'\nНайдено: '+rows.length+' · '+(s.page+1)+'/'+Math.ceil(rows.length/8)},action:{button:'Выбрать изделие',sections:[{title:'Изделия',rows:rs}]}}});
 }
 async function card(to,s,id){
  const all=await visible(),p=all.find(x=>x.id===id);if(!p)return reply(to,'Изделие недоступно. Напишите «каталог».');
  const caption='*'+p.title+'*\n'+makeQuote(all,[{id,qty:1}]).lines[0].price+'\n'+clean(p.description,400);
  try{await send(to,{type:'image',image:{link:new URL('/api/whatsapp/photo?id='+encodeURIComponent(id),site).href,caption}})}catch{await reply(to,caption+'\n'+site+'/#catalog')}
  return buttons(to,'Добавьте изделие или продолжите выбор.',[['add:'+id,'Добавить'],['cart','Подборка'],['catalog','Каталог']]);
 }
 async function handle(m,name){
  if(!phone(m.from)||typeof m.id!=='string'||m.id.length>300)return;
  const to=m.from,user='wa:'+to,key='wa-session/'+to,event='wa-event/'+hash(m.id);
  const job=(locks.get(to)||Promise.resolve()).catch(()=>{}).then(async()=>{
   if(await get(event))return;
   const timestamp=Number(m.timestamp)*1000;if(Number.isFinite(timestamp)&&timestamp<=clock()+60000&&timestamp>clock()-86400000){const last=await get('wa-last-inbound/'+to);if(!last||timestamp>last.at)await save('wa-last-inbound/'+to,{at:timestamp})}
   let s=await get(key)||fresh(m.id);s.name=clean(name,100)||s.name||'Покупатель';
   const persist=()=>save(key,s);
   const input=clean(m.interactive?.button_reply?.id||m.interactive?.list_reply?.id||m.text?.body||m.image?.caption),t=input.toLowerCase().replaceAll('ё','е');
   if(m.type==='image'){
    if(!['note','preview','details'].includes(s.step))await reply(to,'Откройте заказ или подборку, чтобы приложить фото.');
    else if(s.photos.length>=3)await reply(to,'Можно приложить до трёх фото.');
    else{try{const photo=await downloadPhoto(m.image.id);if(!s.photos.includes(photo))s.photos.push(photo);if(input&&!s.note.includes(input))s.note=clean([s.note,input].filter(Boolean).join('\n'));await persist();await preview(to,s)}catch{await reply(to,'Не удалось обработать фото. Пришлите другое изображение.')}}
   }else if(/^veresnik:[a-f0-9]{32}$/.test(t)){
    const code=t.slice(9),dk='wa-draft/'+code,record=await store.getWithMetadata(dk,opts),d=record?.data;
    if(!d||d.expires<clock()||d.claimed&&d.claimed!==user)await reply(to,'Ссылка устарела. Соберите подборку на сайте заново.');
    else if(d.claimed!==user&&!(await save(dk,{...d,claimed:user},{onlyIfMatch:record.etag})).modified)await reply(to,'Ссылка уже использована.');
    else{const existing=await bot.miniStatus(user,code);if(existing)await reply(to,'Заявка уже сохранена: №'+existing.id);else{if(s.id!==code)s={...fresh(m.id,d.items.length?'product':'custom'),id:code,name:s.name,items:d.items,note:d.note};await preview(to,s)}}
   }else if(['menu','меню','привет','start','/start','cancel','отмена'].includes(t)){if(t==='cancel'||t==='отмена')s={...fresh(m.id),name:s.name};await reply(to,menu)}
   else if(['1','catalog','каталог'].includes(t))await listing(to,s);
   else if(t==='next'||t==='prev')await listing(to,s,s.query||'',(s.page||0)+(t==='next'?1:-1));
   else if(t==='2'||t==='поиск'){s.step='search';await reply(to,'🔎 Напишите название: «подставка», «панно», «зеркало».')}
   else if(['3','4','заказ','вопрос'].includes(t)){s={...fresh(m.id,t==='4'||t==='вопрос'?'question':'custom'),name:s.name,step:'note'};await reply(to,'Расскажите о вашей идее или вопросе. Можно приложить фото.')}
   else if(['5','cart','подборка'].includes(t)){if(!s.items.length&&!s.note&&!s.photos.length)await reply(to,'Подборка пока пуста. Напишите «каталог».');else await preview(to,s)}
   else if(t==='6'||t==='мои заявки'){
    const ids=await get('mini-user-orders/'+user)||[],orders=(await Promise.all(ids.slice(-10).reverse().map(id=>get('order/'+id)))).filter(o=>o?.userId===user);
    await reply(to,orders.length?'*Ваши заявки*\n'+orders.map(o=>'№'+o.id+' · '+(statusNames[o.status]||'Уточняется')).join('\n'):'У вас пока нет заявок.');
   }else if(t.startsWith('view:'))await card(to,s,input.slice(5));
   else if(t.startsWith('add:')){
    const id=input.slice(4);if(!(await visible()).some(p=>p.id===id))await reply(to,'Изделие недоступно.');
    else if(s.items.length>=16&&!s.items.some(x=>x.id===id))await reply(to,'В подборке до 16 разных изделий.');
    else{if(s.type!=='product')s={...fresh(m.id),name:s.name};if(s.lastMutation!==m.id){const x=s.items.find(x=>x.id===id);if(x)x.qty=Math.min(99,x.qty+1);else s.items.push({id,qty:1});s.lastMutation=m.id}await persist();await preview(to,s)}
   }else if(t==='edit'&&s.step==='preview'){s.step='details';await reply(to,'Напишите пожелания, размеры или пришлите фото. Для количества напишите «количество 2» (если выбрано одно изделие).')}
   else if(t.startsWith('confirm:')){
    const [,rid,review]=t.split(':');if(!/^[a-f0-9]{32}$/.test(rid)||!(/^[a-f0-9]{16}$/.test(review||'')))return;
    const existing=await bot.miniStatus(user,rid);
    if(existing)await reply(to,'✓ Заявка уже сохранена: №'+existing.id);
    else if(s.id!==rid||s.step!=='preview'||s.review!==review)await reply(to,'Черновик устарел. Откройте подборку.');
    else if(!await ready())await reply(to,'Приём временно недоступен. Подборка сохранена.');
    else{let q;try{q=await quote(s)}catch{await reply(to,'Некоторые изделия недоступны. Соберите подборку заново.');await save(event,{at:clock()},{onlyIfNew:true});return}
     if(q.version!==s.quoteVersion||hash(JSON.stringify([q.version,s.note,s.photos,s.name,s.type])).slice(0,16)!==review)await preview(to,s);
     else if(!s.items.length&&!s.note&&!s.photos.length)await reply(to,'Добавьте детали заявки.');
     else{const fields={user:{id:user,name:s.name},requestId:rid,source:'whatsapp',type:s.type,items:q.lines,contact:'+'+to,city:'',note:s.note,dimensions:'',delivery:'agree',miniPhotos:s.photos,total:q.total};
      const receipt=await bot.submitMini({...fields,fingerprint:hash(JSON.stringify(fields))});s={...fresh(m.id),name:s.name};await persist();await reply(to,'✓ Заявка сохранена.\nНомер: '+receipt.id+'\n'+(receipt.delivered?'Мастер получил уведомление.':'Уведомление мастеру ожидает отправки.')+'\nНапишите «мои заявки», чтобы проверить статус.');}
    }
   }else if(['note','details'].includes(s.step)&&input){if(s.lastMutation!==m.id){const qty=/^количество ([1-9]\d?)$/.exec(t);if(qty&&s.items.length===1)s.items[0].qty=Number(qty[1]);else s.note=clean([s.note,input].filter(Boolean).join('\n'));s.lastMutation=m.id}await persist();await preview(to,s)}
   else if(input)await listing(to,s,input);
   else await reply(to,menu);
   await persist();await save(event,{at:clock()},{onlyIfNew:true});
  });
  locks.set(to,job);try{await job}finally{if(locks.get(to)===job)locks.delete(to)}
 }
 async function webhook(req){
  if(!valid())return response('',404);
  if(req.method==='GET'){const p=new URL(req.url).searchParams;return p.get('hub.mode')==='subscribe'&&p.get('hub.verify_token')===verifyToken?response(p.get('hub.challenge')||''):response('',403)}
  if(req.method!=='POST')return response('',405);
  const bytes=Buffer.from(await req.arrayBuffer());if(bytes.length>1000000)return response('',413);
  if(!verifySignature(bytes,req.headers.get('x-hub-signature-256'),secret))return response('',403);
  let payload;try{payload=JSON.parse(bytes)}catch{return response('',400)}
  try{for(const e of payload.entry||[])for(const c of e.changes||[]){const v=c.value;if(c.field!=='messages'||v?.metadata?.phone_number_id!==phoneId)continue;for(const m of v.messages||[]){if(!['text','interactive','image'].includes(m.type))continue;await handle(m,v.contacts?.find(x=>x.wa_id===m.from)?.profile?.name)}}return response('ok')}catch{return response('',503)}
 }
 async function draft(req,{ip='unknown'}={}){
  const available=valid()&&await ready();if(req.method==='GET')return Response.json({ready:available},{headers:{'Cache-Control':'no-store'}});
  if(req.method!=='POST')return response('',405);if(!available)return response('',503);
  if(req.headers.get('origin')!==site)return response('',403);
  const minute=Math.floor(clock()/60000);if(rates.get('minute')!==minute){rates.clear();rates.set('minute',minute)}
  const count=rates.get(ip)||0,global=rates.get('global')||0;if(count>=5||global>=80)return response('',429);rates.set(ip,count+1);rates.set('global',global+1);
  try{const raw=await req.text();if(raw.length>4096)return response('',413);const {items,note=''}=JSON.parse(raw);
   if(!Array.isArray(items)||items.length>16||typeof note!=='string'||note.length>1000||(!items.length&&!note.trim()))return response('',400);
   const all=await visible(),ids=new Set();for(const x of items){if(!x||ids.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99||!all.some(p=>p.id===x.id))return response('',400);ids.add(x.id)}
   const id=randomBytes(16).toString('hex');await save('wa-draft/'+id,{items:items.map(({id,qty})=>({id,qty})),note:note.trim(),expires:clock()+30*60000},{onlyIfNew:true});
   return Response.json({url:'https://wa.me/'+number+'?text='+encodeURIComponent('veresnik:'+id)},{headers:{'Cache-Control':'no-store'}});
  }catch{return response('',503)}
 }
 return {webhook,draft,handle};
}
