import {statuses,transitions,validatePatch,fail} from './workshop-rules.mjs';
import catalogSearch from '../public/catalog-search.js';
import {randomUUID,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
const now=()=>new Date().toISOString();
const clean=(v,n=500)=>String(v??'').trim().slice(0,n);
const kb=(rows)=>({inline_keyboard:rows});
const btn=(text,callback_data,style)=>({text,callback_data,...style?{style}:{}});
const productEmoji=p=>({mandala:'☀️',squirrel:'🐿️',lady:'🌿',rabbit:'🐇',crescent:'🌙','coaster-set':'☕',bears:'🐻',tree:'🌳',oils:'🫧',mirror:'🪞',samovar:'🫖',dolphins:'🐬',screens:'💡',headrest:'🛁',lion:'🦁',square:'☕',ceiling:'☀️',forge:'🔥','candles-small':'🕯️',heart:'🤍','wall-bath':'🌿',hangings:'🍃','coaster-handle':'☕',broom:'🧹','candles-large':'🕯️',horseshoe:'🧲','round-coasters':'☕',pillows:'🛁','panel-light':'💡','panel-sun-wide':'☀️','panel-flower':'🌼','hearth-set':'🔥'}[p.id]||({'Панно':'🖼️','Фигуры':'🪵','Подставки':'☕','Декор':'🌿','Для бани':'♨️','Для дома':'🏡','Подарки':'🎁','Ковка':'🔥'}[p.kind]||'🌿'));
const menu=()=>kb([[btn('🗂 Каталог в чате','categories'),btn('🔎 Найти изделие','search')],[btn('✏️ Индивидуальный заказ','custom')],[btn('📋 Мои заявки','orders'),btn('💬 Вопрос мастеру','question')],[btn('ℹ️ Доставка и оплата','help')]]);
const back=()=>kb([[btn('Отменить черновик','menu')]]);
const digest=s=>createHash('sha256').update(s).digest('hex');
const statusText={...statuses,new:'Получена',accepted:'Принята · обсуждение',working:'В работе',done:'Выполнена'};
const statusLine=o=>({new:'🟡',accepted:'🟢',working:'🛠',done:'✓'}[o.status]||'•')+' '+(statusText[o.status]||'Уточняется');
const orderType=o=>({product:'Изделия',custom:'Индивидуальный заказ',question:'Вопрос мастеру'}[o.type]||'Заявка');
const equal=(a,b)=>{let x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
const money=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
const price=p=>Array.isArray(p.price)?money(p.price[0])+' – '+money(p.price[1])+' ₽':typeof p.price==='number'?(p.priceFrom?'от ':'')+money(p.price)+' ₽':'по договорённости';
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const normalize=v=>String(v??'').toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim();
const stem=w=>w.length>3?w.replace(/(?:иями|ами|ями|ого|ему|ой|ая|ые|ий|ый|ую|юю|ах|ях|ов|ев|ом|ем|а|я|у|ю|ы|и|е|о)$/,''):w;
const matches=(p,query)=>{const words=normalize([p.title,p.kind,p.tag,p.description,p.details].join(' ')).split(' ');return normalize(query).split(' ').filter(Boolean).every(q=>words.some(w=>w.startsWith(q)||stem(w)===stem(q)))};
const sections={all:'Все изделия',home:'Для дома',bath:'Для бани',gift:'Подарки',search:'Результаты поиска'};
export function createBot({store,catalog,telegram,ownerCode,site,welcomePhoto,whatsappStatus=async()=>true,clock=now}){
 const locks=new Map(),orderLocks=new Map();
 const get=(key)=>store.get(key,{type:'json'});
 async function save(key,obj){await store.setJSON(key,obj)}
 async function send(id,text,markup){return telegram('sendMessage',{chat_id:id,text,...markup?{reply_markup:markup}:{},link_preview_options:{is_disabled:true}})}
 async function home(id,q,buyer=false,welcome=false){
  const master=await getOwner()===id;
  if(master&&!buyer)return panel(id,q,'<b>🌿 Вересник</b>\n\nВыберите, как хотите открыть мастерскую.',kb([[{text:'Открыть свою мастерскую',web_app:{url:new URL('/workshop.html',site).href},style:'success'}],[btn('Посмотреть как покупатель','buyer:home')]]));
  const buttons=menu();buttons.inline_keyboard.unshift([{text:'🌿 Открыть магазин',web_app:{url:new URL('/mini-shop.html',site).href},style:'success'}]);buttons.inline_keyboard.push([{text:'🌐 Официальный сайт ↗',url:site,style:'primary'}]);
  if(master)buttons.inline_keyboard.unshift([btn('← Вернуться в режим мастера','master:home')]);
  const caption='<b>🌿 Вересник</b>\n<i>Мастерская Ильдара Усманова</i>\n\n<b>Изделия с характером.</b>\nРучная работа из можжевельника.\n\nВыберите работу в магазине или расскажите мастеру о своей задумке.';
  if(welcome&&welcomePhoto){try{
   const photo=new URL(welcomePhoto,site).href;
   if(q?.message?.photo&&Number.isSafeInteger(q.message.message_id)){try{return await telegram('editMessageMedia',{chat_id:id,message_id:q.message.message_id,media:{type:'photo',media:photo,caption,parse_mode:'HTML'},reply_markup:buttons})}catch(e){if(e.code==='NOT_MODIFIED')return}}
   const result=await telegram('sendPhoto',{chat_id:id,photo,caption,parse_mode:'HTML',reply_markup:buttons});
   if(Number.isSafeInteger(q?.message?.message_id))await telegram('editMessageReplyMarkup',{chat_id:id,message_id:q.message.message_id,reply_markup:{inline_keyboard:[]}}).catch(()=>{});
   return result;
  }catch{}}
  return panel(id,q,caption,buttons)
 }
 async function formatted(id,text,markup){return telegram('sendMessage',{chat_id:id,text,parse_mode:'HTML',...markup?{reply_markup:markup}:{},link_preview_options:{is_disabled:true}})}
 async function panel(id,q,text,markup){
 const m=q?.message;
 if(m?.text&&Number.isSafeInteger(m.message_id)){
  try{return await telegram('editMessageText',{chat_id:id,message_id:m.message_id,text,parse_mode:'HTML',reply_markup:markup,link_preview_options:{is_disabled:true}})}catch(e){if(e.code==='NOT_MODIFIED')return m}
 }
 const result=await formatted(id,text,markup);
 if((m?.photo||m?.text)&&Number.isSafeInteger(m.message_id))await telegram('editMessageReplyMarkup',{chat_id:id,message_id:m.message_id,reply_markup:{inline_keyboard:[]}}).catch(()=>{});
 return result
 }
 async function getUser(id){return await get('user/'+id)||{step:'menu',draft:null,orders:[],lastUpdate:-1}}
 async function getOwner(){return (await get('owner'))?.id}
 const orderKey=id=>'order/'+id;
 const miniId=(user,rid)=>digest('mini-v6:'+user+':'+rid).slice(0,16);
 const receipt=o=>({id:o.id,status:o.status,delivered:!!o.delivered,total:o.total||'',fingerprint:o.fingerprint});
 const deliveryText={agree:'По согласованию',pickup:'Самовывоз',delivery:'Доставка по согласованию'};
 const summary=o=>['Заявка №'+o.id,'Тип: '+({product:'Изделие',custom:'Индивидуальный заказ',question:'Вопрос'}[o.type]),...(o.items||[]).map(x=>x.title+' — '+x.qty+' шт. ('+x.price+')'),'Имя: '+o.name,'Город: '+(o.city||'не указан'),'Контакт: '+(o.contact||'через Telegram'),...(o.delivery?['Получение: '+deliveryText[o.delivery]]:[]),...(o.dimensions?['Размеры: '+o.dimensions]:[]),...(o.total?['Предварительный итог: '+o.total]:[]),'Пожелания: '+(o.note||'Без дополнительных пожеланий')].join('\n');
 function orderPresentation(o){const lines=(o.items||[]).map(x=>'<b>'+esc(clean(x.title,90))+'</b>\n'+x.qty+' шт. · '+esc(x.price));return ['<b>'+(o.status==='cancelled'?'Отменённая заявка':'Новая заявка')+'</b> · <code>'+esc(o.id)+'</code>',lines.length?lines.join('\n\n'):esc(o.type==='question'?'Вопрос мастеру':'Индивидуальный заказ'),'<b>Клиент</b>\n'+esc(o.name)+(o.username?' · @'+esc(o.username):'')+'\n'+esc(o.contact||'Telegram')+(o.source==='whatsapp'?' · WhatsApp':'')+(o.city?' · '+esc(o.city):''),o.delivery?'<b>Получение</b> · '+esc(deliveryText[o.delivery]):'',o.dimensions?'<b>Размеры</b>\n'+esc(o.dimensions):'',o.total?'<b>Предварительный итог</b> · '+esc(o.total):'',o.note?'<b>Пожелания</b>\n'+esc(clean(o.note,700)):'',(o.photos?.length||o.miniPhotos?.length)?'📎 Фото: '+((o.photos?.length||0)+(o.miniPhotos?.length||0)):'','<i>Подробности доступны в управлении мастерской.</i>'].filter(Boolean).join('\n\n')}
 function ownerButtons(o){return kb([[{text:'Открыть заявку',web_app:{url:new URL('/workshop.html?order='+o.id,site).href},style:'success'}],[{text:'Написать клиенту',url:o.source==='whatsapp'?'https://wa.me/'+o.userId.slice(3):o.username?'https://t.me/'+o.username:'tg://user?id='+o.userId}]])}
 async function indexOrder(id){for(let i=0;i<8;i++){const r=await store.getWithMetadata('order-index',{type:'json'});const ids=new Set(r?.data||[]);if(ids.has(id))return;ids.add(id);const w=await store.setJSON('order-index',[...ids],r?{onlyIfMatch:r.etag}:{onlyIfNew:true});if(w.modified)return}throw Error('index contention')}
 async function pending(id,add){for(let i=0;i<8;i++){const r=await store.getWithMetadata('pending',{type:'json'});const ids=new Set(r?.data||[]);if(ids.has(id)===add)return;if(add)ids.add(id);else ids.delete(id);const w=await store.setJSON('pending',[...ids],r?{onlyIfMatch:r.etag}:{onlyIfNew:true});if(w.modified)return}throw Error('pending contention')}
 async function notify(o){
  const owner=await getOwner();if(!owner)return false;
  if(o.delivered)return true;
  try{
   if(!o.notification){const m=await formatted(owner,orderPresentation(o),ownerButtons(o));o.notification=m?.message_id||true;await save(orderKey(o.id),o);if(o.userId===owner)console.log('Shop self-order notification accepted by Telegram: '+o.id)}
   let i=o.photosSent||0;for(;i<(o.photos||[]).length;i++){await telegram('sendPhoto',{chat_id:owner,photo:o.photos[i],caption:'Заявка №'+o.id});o.photosSent=i+1;await save(orderKey(o.id),o)}
   let j=o.miniPhotosSent||0;for(;j<(o.miniPhotos||[]).length;j++){await telegram('sendPhoto',{chat_id:owner,photo:Buffer.from(o.miniPhotos[j],'base64'),caption:'Заявка №'+o.id});o.miniPhotosSent=j+1;await save(orderKey(o.id),o)}
   o.delivered=true;await save(orderKey(o.id),o);if(!o.customerUpdate&&!o.ownerCancelNotice)await pending(o.id,false);return true
  }catch{return false}
 }
 const visible=async()=>(await catalog()).filter(p=>!p.hidden&&p.id!=='any-idea');
 async function categories(id,q){const list=await visible();await panel(id,q,'<b>🌿 Каталог мастерской</b>\n\n'+list.length+' авторских работ. Выберите раздел или найдите нужное изделие по названию.',kb([[{text:'Открыть магазин с фотографиями',web_app:{url:new URL('/mini-shop.html',site).href},style:'success'}],[btn('🔎 Поиск по названию','search','primary')],[btn('Все изделия · '+list.length,'list:all:0')],[btn('🏡 Для дома','list:home:0'),btn('♨️ Для бани','list:bath:0')],[btn('🎁 Подарки','list:gift:0')],[{text:'Весь каталог на сайте ↗',url:site+'/#catalog'}],[btn('← Главное меню','menu')]]))}
 async function results(id,s,kind,n,q){let list=await visible();if(kind==='search')list=catalogSearch.search(list,s.searchQuery||'');else{if(kind!=='all')list=list.filter(p=>p.purposes===kind);list.sort((a,b)=>a.title.localeCompare(b.title,'ru'))}const count=list.length,pages=Math.max(1,Math.ceil(count/8));n=Math.max(0,Math.min(pages-1,n));s.catalogContext={kind,page:n};const rows=list.slice(n*8,n*8+8).map(p=>[btn(productEmoji(p)+' '+p.title.slice(0,48)+' · '+price(p),'view:'+p.id)]);if(pages>1){const nav=[];if(n>0)nav.push(btn('‹ Назад','list:'+kind+':'+(n-1)));nav.push(btn((n+1)+' / '+pages,'noop'));if(n<pages-1)nav.push(btn('Далее ›','list:'+kind+':'+(n+1)));rows.push(nav)}rows.push([btn('🔎 Поиск','search'),btn('← Разделы','categories')]);const text='<b>'+esc(sections[kind]||'Каталог')+'</b>\n'+(kind==='search'?'Запрос: '+esc(s.searchQuery||'')+'\n':'')+'\n'+(count?'Найдено: '+count+' · страница '+(n+1)+' из '+pages+'\nВыберите изделие, чтобы увидеть фото и детали.':'Ничего не найдено. Попробуйте другое название.');const markup=kb(rows);await panel(id,q,text,markup)}
 async function page(id,n){await results(id,{},'all',n)}
 async function card(id,s,p,index=0,q){const photos=p.photos||[];index=Math.max(0,Math.min(Math.max(0,photos.length-1),index));const availability=p.availability==='ready'?'В наличии':p.availability==='order'?'Изготовление под заказ':'Наличие уточняется';const sizes=(p.sizeRows||[]).map(r=>[r.label,r.value].filter(Boolean).join(': ')).join(' · ');const caption='<b>'+productEmoji(p)+' '+esc(clean(p.title,150))+'</b>\n<i>'+esc(p.kind||'Авторское изделие')+'</i>\n\n<b>'+esc(price(p))+'</b>\n<i>'+esc(availability)+'</i>'+(sizes?'\n📏 '+esc(clean(sizes,130)):'')+(p.description?'\n\n<b>О работе</b>\n'+esc(clean(p.description,350)):'')+(p.details?'\n\n<i>'+esc(clean(p.details,130))+'</i>':'');const context=s.catalogContext||{kind:'all',page:0};const rows=[[btn('Оставить заявку','quick:'+p.id,'success')],[{text:'Открыть в магазине ↗',web_app:{url:new URL('/mini-shop.html?product='+encodeURIComponent(p.id),site).href}}]];if(photos.length>1){rows.push([...(index?[btn('‹','photo:'+p.id+':'+(index-1))]:[]),btn('Фото '+(index+1)+' / '+photos.length,'noop'),...(index<photos.length-1?[btn('›','photo:'+p.id+':'+(index+1))]:[])])}rows.push([btn('← К списку','list:'+context.kind+':'+context.page),btn('🔎 Поиск','search')]);const markup=kb(rows);if(photos[index]){const photo=photos[index],url=new URL(photo.startsWith('/')?photo:'/assets/'+photo,site).href;try{if((q?.message?.photo||q?.message?.text)&&Number.isSafeInteger(q.message.message_id)){try{await telegram('editMessageMedia',{chat_id:id,message_id:q.message.message_id,media:{type:'photo',media:url,caption,parse_mode:'HTML'},reply_markup:markup});return}catch(e){if(e.code==='NOT_MODIFIED')return}}await telegram('sendPhoto',{chat_id:id,photo:url,caption,parse_mode:'HTML',reply_markup:markup});if(Number.isSafeInteger(q?.message?.message_id))await telegram('editMessageReplyMarkup',{chat_id:id,message_id:q.message.message_id,reply_markup:{inline_keyboard:[]}}).catch(()=>{});return}catch{}}await panel(id,q,caption,markup)}
 async function browse(id,kind,n,q){const list=(await visible()).filter(p=>kind==='all'||p.purposes===kind);if(!list.length)return categories(id);await card(id,{catalogContext:{kind,page:0}},list[Math.max(0,Math.min(list.length-1,n))],0,q)}
 function draft(type,from){return {id:randomUUID().replaceAll('-','').slice(0,16),type,items:[],name:clean([from.first_name,from.last_name].filter(Boolean).join(' '),100)||'Покупатель',username:/^[A-Za-z0-9_]{5,32}$/.test(from.username||'')?from.username:'',city:'',contact:'',note:'',photos:[]}}
 async function preview(id,s,q){s.step='preview';await save('user/'+id,s);const d=s.draft;const lines=d.items.map(x=>'<b>'+esc(x.title)+'</b>\n'+x.qty+' шт. · '+esc(x.price));const text=['<b>Проверьте заявку</b>',lines.length?lines.join('\n\n'):(d.type==='question'?'Вопрос мастеру':'Индивидуальный заказ'),'<b>Контакты</b>\n'+esc(d.name)+' · '+esc(d.contact||'Telegram')+(d.city?'\n'+esc(d.city):''),d.note?'<b>Пожелания</b>\n'+esc(d.note):'',d.photos.length?'📎 Фото: '+d.photos.length:'','<i>Нажимая «Отправить заявку», вы разрешаете передать данные и фотографии мастеру. Оплата не требуется.</i>'].filter(Boolean).join('\n\n');await panel(id,q,text,kb([[btn('✓ Отправить заявку','confirm:'+s.draft.id+(s.draft.revision?':'+s.draft.revision:''),'success')],[btn('📎 Добавить фото','draft:'+d.id+':photos'),btn('✏️ Уточнить детали','draft:'+d.id+':details')],[btn('Отмена','draft:'+d.id+':cancel')]]))}
 function orderDetails(o,owner=false){
 const lines=(o.items||[]).map(x=>'• '+esc(clean(x.title,90))+' · '+x.qty+' шт. — '+esc(clean(x.price,70))+(x.subtotal?' / '+esc(clean(x.subtotal,70)):''));
 return ['<b>'+esc(orderType(o))+'</b> · <code>'+esc(o.id)+'</code>',statusLine(o)+' · '+esc(String(o.created||'').slice(0,10)),lines.join('\n'),o.total?'<b>Предварительный итог</b> · '+esc(o.total):'',o.agreedPrice!=null?'<b>Согласовано</b> · '+money(o.agreedPrice)+' ₽':'',o.dueDate?'Срок: '+esc(o.dueDate):'',o.delivery?'Получение: '+esc(deliveryText[o.delivery]||'По согласованию'):'',o.dimensions?'Размеры: '+esc(clean(o.dimensions,200)):'',owner?'<b>Клиент</b>\n'+esc(clean(o.name,100))+' · '+esc(clean(o.contact||'Telegram',150)):'',o.city?'Город: '+esc(clean(o.city,120)):'',o.note?'<b>Пожелания</b>\n'+esc(clean(o.note,500)):'',(o.photos?.length||o.miniPhotos?.length)?'📎 Фото: '+((o.photos?.length||0)+(o.miniPhotos?.length||0)):'',!o.delivered?'⏳ Уведомление ожидает передачи мастеру':'','<i>Окончательная стоимость и сроки согласуются с мастером.</i>'].filter(Boolean).join('\n\n')
 }
 async function orderList(id,s,page,q,owner=false){
 let ids=owner?(await get('order-index')||[]):[...new Set([...(s.orders||[]),...(await get('mini-user-orders/'+id)||[])])];if(owner){const visible=[];for(let i=0;i<ids.length;i+=12){const batch=await Promise.all(ids.slice(i,i+12).map(oid=>get(orderKey(oid))));visible.push(...batch.filter(o=>o&&!o.masterArchived).map(o=>o.id))}ids=visible}if(!owner){const visible=[];for(let i=0;i<ids.length;i+=12){const batch=await Promise.all(ids.slice(i,i+12).map(oid=>get(orderKey(oid))));visible.push(...batch.filter(o=>o?.userId===id&&!o.customerArchived).map(o=>o.id))}ids=visible}
 const pages=Math.max(1,Math.ceil(ids.length/6));page=Math.max(0,Math.min(pages-1,page));const orders=[];
 for(const oid of [...ids].reverse().slice(page*6,page*6+6)){const o=await get(orderKey(oid));if(o&&(owner||o.userId===id))orders.push(o)}
 const prefix=owner?'admin:page:':'orders:',rows=orders.map(o=>[btn(statusLine(o)+' · '+clean(owner?o.name:o.items?.[0]?.title||orderType(o),30)+' · '+o.id.slice(0,6),(owner?'admin:view:':'order:view:')+o.id)]);
 if(pages>1)rows.push([...(page?[btn('‹',prefix+(page-1))]:[]),btn((page+1)+' / '+pages,'noop'),...(page<pages-1?[btn('›',prefix+(page+1))]:[])]);
 if(!owner)rows.push([btn('💬 Вопрос мастеру','question')]);rows.push([btn(owner?'← Управление':'← Главное меню',owner?'admin':'menu')]);
 return panel(id,q,'<b>'+(owner?'Заявки мастерской':'Мои заявки')+'</b>\n\n'+(orders.length?orders.map(o=>'№'+esc(o.id)+' · '+statusLine(o)+'\n'+esc(clean(owner?o.name:o.items?.[0]?.title||orderType(o),70))).join('\n\n'):'Пока нет заявок в этом разделе.')+'\n\n<i>Выберите заявку для подробностей.</i>',kb(rows))
 }
 async function process(u){
  const q=u.callback_query,m=u.message,from=q?.from||m?.from,chat=q?.message?.chat||m?.chat;if(!from||chat?.type!=='private'||String(chat.id)!==String(from.id))return;
  const id=String(from.id),key='user/'+id,s=await getUser(id),update=Number(u.update_id);
  if(!Number.isSafeInteger(update))return;
  if(update<=s.lastUpdate){if(q)await telegram('answerCallbackQuery',{callback_query_id:q.id}).catch(()=>{});return}
  const t=clean(m?.text,2000);let a=q?.data||'';
  if(q)await telegram('answerCallbackQuery',{callback_query_id:q.id}).catch(()=>{});
  const bound=a.match(/^draft:([a-f0-9]{16}):(photos|details|preview|cancel)$/);
  if(bound){if(s.draft?.id!==bound[1]){await panel(id,q,'Этот черновик уже закрыт. Откройте меню.',kb([[btn('← Главное меню','menu')]]));s.lastUpdate=update;await save(key,s);return}a=bound[2]==='cancel'?'menu':bound[2]}
  if(t.startsWith('/owner ')){
   if(!ownerCode||!equal(t.slice(7).trim(),ownerCode)){await send(id,'Неверный код подключения.');}
   else{const existing=await getOwner();if(existing===id)await send(id,'Вы уже подключены как мастер.');else if(existing)await send(id,'Мастер уже подключён.');else{const r=await store.setJSON('owner',{id,at:clock()},{onlyIfNew:true});await send(id,r.modified?'Мастер подключён. Новые заявки будут поступать сюда.':'Мастер уже подключён.')}}
  }else if(a==='admin'||t==='/admin'){if(await getOwner()===id){await panel(id,q,'<b>⚙ Управление мастерской</b>\n\nЗаявки покупателей, обработка заказов и связь с клиентами.',kb([[btn('🟡 Новые заявки','admin:recent:new','primary')],[btn('🛠 Текущие заявки','admin:recent:active')],[btn('📋 Все заявки','admin:orders')],[btn('Передать управление','admin:transfer')],[btn('← Меню покупателя','menu')]]))}}
  else if(/^admin:recent:(new|active)$/.test(a)){if(await getOwner()===id){const mode=a.split(':')[2],ids=(await get('order-index')||[]).slice(-30).reverse(),orders=[];for(let i=0;i<ids.length;i+=5){const batch=await Promise.all(ids.slice(i,i+5).map(oid=>get(orderKey(oid))));orders.push(...batch.filter(o=>o&&!o.masterArchived&&(mode==='new'?o.status==='new':['accepted','agreed','working','ready'].includes(o.status))))}const rows=orders.slice(0,12).map(o=>[btn(statusLine(o)+' · '+clean(o.name,25)+' · '+o.id.slice(0,6),'admin:view:'+o.id)]);rows.push([btn('Все заявки','admin:orders'),btn('← Управление','admin')]);await panel(id,q,'<b>'+(mode==='new'?'Новые заявки':'Текущие заявки')+'</b>\n\nСреди последних 30 заявок: '+orders.length+'.'+(orders.length>12?' Показаны первые 12.':'')+'\nВыберите заявку или откройте полный список.',kb(rows))}}
  else if(t==='/start master'||a==='master:home'){if(await getOwner()===id){s.buyerMode=false;s.step='menu';s.draft=null;await home(id,q)}else await home(id,q)}
  else if(a==='buyer:home'){s.buyerMode=await getOwner()===id;s.step='menu';s.draft=null;await home(id,q,true,true)}
  else if(a==='admin:orders'||/^admin:page:\d+$/.test(a)){if(await getOwner()===id)await orderList(id,s,Number(a.split(':')[2])||0,q,true)}
  else if(a.startsWith('admin:view:')){if(await getOwner()===id){const oid=a.slice(11);if(/^[a-f0-9]{16}$/.test(oid)){const o=await get(orderKey(oid));if(o){const k=ownerButtons(o);k.inline_keyboard.push([btn('← Заявки','admin:orders')]);await panel(id,q,orderDetails(o,true),k)}}}}
  else if(a==='admin:transfer'){if(await getOwner()===id)await send(id,'Передача управления: новый мастер получит доступ ко всем заявкам, а ваш аккаунт потеряет права мастера. Создать одноразовую ссылку на 15 минут?',kb([[btn('Создать ссылку','admin:transfer:confirm')],[btn('Отмена','admin')]]))}
  else if(a==='admin:transfer:confirm'){const owner=await store.getWithMetadata('owner',{type:'json'});if(owner?.data.id===id){const code=randomBytes(24).toString('hex');const r=await store.setJSON('owner',{...owner.data,transfer:{hash:digest(code),expires:Date.now()+900000}},{onlyIfMatch:owner.etag});if(r.modified)await send(id,'Перешлите ссылку только новому мастеру. Она действует 15 минут.\nhttps://t.me/VeresnikShopBot?start=transfer_'+code,kb([[btn('Отменить передачу','admin:transfer:cancel')]]))}}
  else if(a==='admin:transfer:cancel'){const owner=await store.getWithMetadata('owner',{type:'json'});if(owner?.data.id===id){const {transfer,...rest}=owner.data;await store.setJSON('owner',rest,{onlyIfMatch:owner.etag});await send(id,'Передача отменена.')}}
  else if(/^\/start transfer_[a-f0-9]{48}$/.test(t)){const owner=await store.getWithMetadata('owner',{type:'json'});const tr=owner?.data.transfer;if(owner?.data.id!==id&&tr&&tr.expires>Date.now()&&equal(tr.hash,digest(t.slice(16)))){await send(id,'Подтвердите получение прав мастера. Вам будут доступны заявки покупателей.',kb([[btn('Стать мастером','claim:'+t.slice(16))],[btn('Отмена','menu')]]))}else await send(id,'Ссылка недействительна или истекла.',menu())}
  else if(/^claim:[a-f0-9]{48}$/.test(a)){const owner=await store.getWithMetadata('owner',{type:'json'});const tr=owner?.data.transfer;if(owner?.data.id!==id&&tr&&tr.expires>Date.now()&&equal(tr.hash,digest(a.slice(6)))){const result=await store.setJSON('owner',{id,at:clock()},{onlyIfMatch:owner.etag});if(result.modified){await send(id,'Вы подключены как мастер. Новые заявки будут поступать сюда.');await send(owner.data.id,'Управление передано новому мастеру. Ваши права мастера отключены.').catch(()=>{});await home(id)}}}
  else if(t==='/pending'&&(await getOwner())===id){await retry();await send(id,'Повторная передача ожидающих заявок выполнена.');}
  else if(t==='/owner'){await send(id,(await getOwner())===id?'Вы подключены как мастер.':'Для подключения нужен личный код владельца.')}
  else if(a.startsWith('status:')){
   if(await getOwner()===id){const [,oid,next]=a.split(':');if(/^[a-f0-9]{16}$/.test(oid)){{let o=await get(orderKey(oid));if(o){if(({new:'accepted',accepted:'working',working:'done'}[o.status]===next))try{o=await changeOrder(id,oid,{status:next},o.workshopVersion||0)}catch(e){if(e.status!==409)throw e;o=await get(orderKey(oid))}await panel(id,q,orderDetails(o,true),ownerButtons(o))}}} }
  }else if(/^\/start order_[a-f0-9]{32}$/.test(t)){const code=t.slice(13);const stableId=code.slice(0,16);const previousOrder=await get(orderKey(stableId));if(previousOrder?.userId===id){await send(id,'Эта подборка уже оформлена: №'+stableId,menu());s.lastUpdate=update;await save(key,s);return}if(s.draft?.id===stableId){await send(id,'Подборка уже загружена. Продолжите оформление или отмените его.',back());s.lastUpdate=update;await save(key,s);return}const record=await store.getWithMetadata('draft/'+code,{type:'json'});const data=record?.data;if(!data||Date.now()>data.expires||data.claimed&&data.claimed!==id){await send(id,'Ссылка устарела. Соберите подборку заново на сайте.',menu())}else{const list=await catalog();const items=data.items.map(x=>{const p=list.find(p=>p.id===x.id&&!p.hidden);return p?{id:p.id,title:p.title,qty:x.qty,price:price(p)}:null});if(items.some(x=>!x)){await send(id,'Некоторые изделия больше недоступны. Проверьте каталог.',menu())}else{const claim=await store.setJSON('draft/'+code,{...data,claimed:id},{onlyIfMatch:record.etag});if(!claim.modified){await send(id,'Ссылка уже использована. Попробуйте снова.',menu())}else{s.draft=draft(items.length?'product':'custom',from);s.draft.id=stableId;s.draft.items=items;s.draft.note=clean(data.note,1000);s.draft.contact='Telegram';await preview(id,s,q)}}}}
  else if(t==='/start custom'){s.draft=draft('custom',from);s.step='note';await formatted(id,'<b>Индивидуальный заказ</b>\n\nРасскажите о вашей идее: форма, размер, назначение. Фото можно добавить следующим шагом.',back())}
  else if((t.startsWith('/start')&&t!=='/start orders'&&t!=='/start question'&&t!=='/start master'&&!/^\/start ask_[a-f0-9]{16}$/.test(t))||t==='/menu'||a==='menu'){s.draft=null;s.step='menu';if(t)s.buyerMode=false;await home(id,q,s.buyerMode===true,!!t&&t.startsWith('/start'))}
  else if(a==='categories'||t==='/catalog'){s.step='menu';await categories(id,q)}
  else if(a==='search'||t==='/search'){s.step='search';await panel(id,q,'<b>🔎 Найти изделие</b>\n\nВведите название, вид или часть слова. Поиск понимает словоформы и опечатки.\n\n<i>Например: зеркало, белочка, подставка.</i>',kb([[btn('🪞 Зеркала','hint:зеркало'),btn('🐿 Фигуры','hint:фигуры')],[btn('☕ Подставки','hint:подставка'),btn('🖼 Панно','hint:панно')],[btn('← Каталог','categories')]]))}
  else if(a.startsWith('hint:')&&['зеркало','фигуры','подставка','панно'].includes(a.slice(5))){s.searchQuery=a.slice(5);s.step='menu';await results(id,s,'search',0,q)}
  else if(/^list:(all|home|bath|gift|search):\d+$/.test(a)){const [,kind,n]=a.split(':');s.step='menu';await results(id,s,kind,Number(n),q)}
  else if(a.startsWith('view:')||a.startsWith('photo:')){const [,pid,n]=a.split(':');const p=(await visible()).find(p=>p.id===pid);if(p){s.step='menu';await card(id,s,p,Number(n)||0,q)}else await panel(id,q,'Эта работа больше недоступна.',kb([[btn('← Каталог','categories')]]))}
  else if(s.step==='search'&&t&&!t.startsWith('/')){s.searchQuery=clean(t,100);s.step='menu';await results(id,s,'search',0)}
  else if(/^browse:(all|home|bath|gift):\d+$/.test(a)){const [,kind,n]=a.split(':');await browse(id,kind,Number(n),q)}
  else if(a.startsWith('quick:')){const p=(await catalog()).find(p=>!p.hidden&&p.id!=='any-idea'&&p.id===a.slice(6));if(p){s.draft=draft('product',from);s.draft.items=[{id:p.id,title:p.title,price:price(p),qty:1}];s.draft.contact='Telegram';await preview(id,s)}}
  else if(a==='details'&&s.draft&&s.step==='preview'){s.step=s.draft.type==='product'&&s.draft.items.length===1?'qty':'note';await send(id,s.step==='qty'?'Сколько изделий нужно? Введите число от 1 до 99.':'Напишите пожелания.',back())}
  else if(a==='skipcity'&&s.draft&&s.step==='city'){s.step='contact';await send(id,'Как с вами связаться?',kb([[btn('Через Telegram','tgcontact')],[btn('Отмена','menu')]]))}
  else if(a==='tgcontact'&&s.draft&&s.step==='contact'){s.draft.contact='Telegram';await preview(id,s)}
  else if(a.startsWith('catalog:')){await page(id,Number(a.split(':')[1])||0)}
  else if(a.startsWith('pick:')){
   const p=(await catalog()).find(p=>!p.hidden&&p.id!=='any-idea'&&p.id===a.slice(5));if(!p){await send(id,'Изделие недоступно. Откройте каталог.',menu())}else{const d=draft('product',from);d.items=[{id:p.id,title:p.title,price:price(p),qty:1}];s.draft=d;s.step='qty';const photo=p.photos?.[0];if(photo){const url=new URL(photo.startsWith('/')?photo:'/assets/'+photo,site).href;await telegram('sendPhoto',{chat_id:id,photo:url,caption:clean(p.title+'\n'+price(p)+'\n'+(p.description||''),900)}).catch(()=>{})}await send(id,p.title+'\nСколько изделий нужно? Введите число от 1 до 99.',back())}
  }else if(a==='custom'||a==='question'||t==='/start question'){s.draft=draft(t==='/start question'?'question':a,from);s.step='note';await panel(id,q,a==='custom'?'<b>✏️ Индивидуальный заказ</b>\n\nРасскажите о форме, назначении и размерах изделия. После текста можно добавить фотографии.':'<b>💬 Вопрос мастеру</b>\n\nНапишите вопрос. Перед отправкой вы сможете проверить текст и приложить фото.',back())}
  else if(a==='help'){await panel(id,q,'<b>ℹ️ Доставка и оплата</b>\n\n<b>Наличие и сроки</b>\nГотовность изделия уточнит мастер.\n\n<b>Получение</b>\nСамовывоз или доставка по согласованию.\n\n<b>Оплата</b>\nПри оформлении заявки платить не нужно. Окончательную стоимость и условия обсудит мастер.',kb([[btn('💬 Задать вопрос','question')],[btn('← Главное меню','menu')]]))}
  else if(a==='orders'||t==='/start orders'||t==='/orders'||/^orders:\d+$/.test(a)){s.step='menu';await orderList(id,s,Number(a.split(':')[1])||0,q)}
  else if(/^order:view:[a-f0-9]{16}$/.test(a)){const o=await get(orderKey(a.slice(11)));if(o&&o.userId===id){await panel(id,q,orderDetails(o),kb([[btn('💬 Уточнить у мастера','order:ask:'+o.id)],...(['new','accepted'].includes(o.status)?[[btn('Отменить заявку','order:cancel:'+o.id)]]:[]),...(['done','cancelled'].includes(o.status)&&!o.customerArchived?[[btn('Убрать из списка','order:archive:'+o.id)]]:[]),[btn('← Мои заявки','orders')]]))}else await panel(id,q,'Заявка недоступна.',kb([[btn('← Мои заявки','orders')]]))}
  else if(/^order:cancel:[a-f0-9]{16}$/.test(a)){const oid=a.slice(13),o=await get(orderKey(oid));if(o?.userId===id&&['new','accepted'].includes(o.status))await panel(id,q,'Отменить заявку №'+oid+'? Мастер получит уведомление.',kb([[btn('Да, отменить','order:cancel-confirm:'+oid)],[btn('Назад','order:view:'+oid)]]));else await panel(id,q,'Отмена недоступна. Уточните у мастера.',kb([[btn('Мои заявки','orders')]]))}
  else if(/^order:(cancel-confirm|archive):[a-f0-9]{16}$/.test(a)){const [,kind,oid]=a.split(':');try{await customerOrderAction(id,oid,kind==='archive'?'archive':'cancel');await panel(id,q,kind==='archive'?'Заявка убрана из списка. Её можно вернуть в профиле магазина.':'Заявка отменена. Мастер получит уведомление.',kb([[btn('Мои заявки','orders')]]))}catch(e){await panel(id,q,e.status?e.message:'Не удалось выполнить действие. Повторите.',kb([[btn('Мои заявки','orders')]]))}}
  else if(/^order:ask:[a-f0-9]{16}$/.test(a)||/^\/start ask_[a-f0-9]{16}$/.test(t)){const o=await get(orderKey(a.startsWith('order:ask:')?a.slice(10):t.slice(11)));if(o&&o.userId===id){s.draft=draft('question',from);s.draft.relatedOrder=o.id;s.step='note';await panel(id,q,'<b>Вопрос по заявке</b> · <code>'+esc(o.id)+'</code>\n\nНапишите, что хотите уточнить.',back())}else await panel(id,q,'Заявка недоступна.',kb([[btn('← Мои заявки','orders')]]))}
  else if(a==='photos'&&s.draft&&s.step==='preview'){s.step='photo';await panel(id,q,'<b>📎 Фотографии и эскизы</b>\n\nПришлите до 5 фотографий. Уже приложено: '+s.draft.photos.length+' из 5.\nКогда закончите, вернитесь к проверке.',kb([[btn('К проверке заявки','preview','success')],[btn('Отменить черновик','menu')]]))}
  else if(a==='preview'&&s.draft&&['photo','preview'].includes(s.step)){await preview(id,s,q)}
  else if(a.startsWith('confirm:')){
   const [,oid,revision]=a.split(':');if(s.draft&&s.step==='preview'&&s.draft.id===oid){let o=await get(orderKey(oid));if(!o){
    if(s.draft.revision&&revision!==s.draft.revision){await preview(id,s,q);s.lastUpdate=update;await save(key,s);return}
    if(s.draft.type==='product'){const list=await visible();const current=s.draft.items.map(x=>{const p=list.find(p=>p.id===x.id);return p?{...x,title:p.title,price:price(p)}:null});if(current.some(x=>!x)){await panel(id,q,'Некоторые изделия больше недоступны. Соберите новую подборку.',kb([[btn('← Каталог','categories'),btn('Отмена','menu')]]));s.lastUpdate=update;await save(key,s);return}if(current.some((x,i)=>x.price!==s.draft.items[i].price||x.title!==s.draft.items[i].title)){s.draft.items=current;s.draft.revision=randomBytes(4).toString('hex');await formatted(id,'<b>Каталог изменился.</b> Проверьте обновлённые цены и подтвердите заявку заново.');await preview(id,s,q);s.lastUpdate=update;await save(key,s);return}}
    await pending(oid,true);o={...s.draft,userId:id,status:'new',created:clock(),delivered:false,photosSent:0};let result=await store.setJSON(orderKey(oid),o,{onlyIfNew:true});if(!result.modified)o=await get(orderKey(oid))}
    if(o.userId!==id)throw Error('order owner mismatch');await indexOrder(oid);if(!s.orders.includes(oid))s.orders.push(oid);s.draft=null;s.step='menu';await save(key,s);const sent=await deliver(o.id);await formatted(id,'<b>✓ Заявка сохранена</b>\n\nНомер: <code>'+esc(oid)+'</code>\n'+(sent?'Мастер получил уведомление и сможет связаться с вами.':'Заявка сохранена, уведомление ожидает отправки.'),kb([[btn('Мои заявки','orders')],[btn('В главное меню','menu')]]))
   }else if(s.orders.includes(oid)){await panel(id,q,'Заявка №'+oid+' уже оформлена.',kb([[btn('Открыть заявку','order:view:'+oid)],[btn('← Главное меню','menu')]]))}else await panel(id,q,'Черновик больше не актуален. Откройте меню.',kb([[btn('← Главное меню','menu')]]))
  }else if(s.draft&&s.step==='qty'&&t){const qty=Number(t);if(!/^\d{1,2}$/.test(t)||qty<1||qty>99)await send(id,'Введите целое число от 1 до 99.',back());else{s.draft.items[0].qty=qty;s.step='note';await send(id,'Укажите желаемые размеры и пожелания. Если всё подходит, напишите «Без изменений».',back())}}
  else if(s.draft&&s.step==='note'&&t){s.draft.note=(s.draft.relatedOrder?'По заявке №'+s.draft.relatedOrder+'\n':'')+t;if(s.draft.type!=='product'){s.draft.contact='Telegram';await preview(id,s)}else{s.step='city';await send(id,'Ваш город (необязательно).',kb([[btn('Пропустить','skipcity')],[btn('Отмена','menu')]]))}}
  else if(s.draft&&s.step==='city'&&t){s.draft.city=clean(t,120);s.step='contact';await send(id,'Как с вами связаться? Можно указать телефон.',kb([[btn('Через Telegram','tgcontact')],[btn('Отмена','menu')]]))}
  else if(s.draft&&s.step==='contact'&&(t||m?.contact)){s.draft.contact=clean(m?.contact?.phone_number||t,150);await preview(id,s)}
  else if(s.draft&&s.step==='photo'&&m?.photo?.length){if(s.draft.photos.length<5)s.draft.photos.push(m.photo.at(-1).file_id);await send(id,'Фото: '+s.draft.photos.length+' / 5',kb([[btn('Готово','preview')]]))}
  else if(a==='noop'){}
  else if(q){await panel(id,q,'Эта кнопка больше не актуальна. Откройте нужный раздел заново.',kb([[btn('← Главное меню','menu')],[btn('Мои заявки','orders')]]))}
  else if(s.step==='menu'&&t&&!t.startsWith('/')){s.searchQuery=clean(t,100);await results(id,s,'search',0)}
  else if(s.step==='menu')await home(id);
  else await send(id,'Продолжите оформление или нажмите «Отмена».',back());
  s.lastUpdate=update;await save(key,s)
 }
 async function indexMini(user,id){for(let i=0;i<8;i++){const key='mini-user-orders/'+user,r=await store.getWithMetadata(key,{type:'json'});const ids=new Set(r?.data||[]);if(ids.has(id))return;ids.add(id);const w=await store.setJSON(key,[...ids],r?{onlyIfMatch:r.etag}:{onlyIfNew:true});if(w.modified)return}throw Error('mini index contention')}
 async function repairMini(o){await indexOrder(o.id);await indexMini(o.userId,o.id);if(!o.delivered)await pending(o.id,true)}
 async function miniStatus(user,rid){const oid=miniId(user,rid);return orderLock(oid,async()=>{const o=await get(orderKey(oid));if(!o||o.userId!==user||o.requestId!==rid)return null;await repairMini(o);return receipt(o)})}
 async function submitMini(x){const oid=miniId(x.user.id,x.requestId);return orderLock(oid,async()=>{
  let o=await get(orderKey(oid));if(!o){await pending(oid,true);o={...draft(x.source==='whatsapp'?x.type:'product',{first_name:x.user.name,username:x.user.username}),id:oid,userId:x.user.id,requestId:x.requestId,fingerprint:x.fingerprint,items:x.items,contact:x.contact,city:x.city,note:x.note,dimensions:x.dimensions,delivery:x.delivery,total:x.total,miniPhotos:x.miniPhotos,status:'new',created:clock(),delivered:false,photosSent:0,source:x.source==='whatsapp'?'whatsapp':'mini-v6'};const r=await store.setJSON(orderKey(oid),o,{onlyIfNew:true});if(!r.modified)o=await get(orderKey(oid))}
  if(o.userId!==x.user.id||o.requestId!==x.requestId||o.fingerprint!==x.fingerprint)throw Object.assign(Error('Эта операция уже сохранена. Проверьте её результат.'),{status:409});
  await repairMini(o);
  // The durable order and queue precede all delivery. Telegram failure is not a failed order.
  await notify(o);return receipt(o)
 })}
 function orderLock(id,fn){const prev=orderLocks.get(id)||Promise.resolve();const j=prev.catch(()=>{}).then(fn);orderLocks.set(id,j);j.finally(()=>{if(orderLocks.get(id)===j)orderLocks.delete(id)}).catch(()=>{});return j}
 async function sendCustomerUpdate(o){
 if(!o.customerUpdate)return true;try{if(o.source==='whatsapp'){if(!await whatsappStatus(o))return false;delete o.customerUpdate;await save(orderKey(o.id),o);return true}if(o.userId!==await getOwner())await formatted(o.userId,'<b>Статус заявки обновлён</b>\n\n<code>'+esc(o.id)+'</code> · '+statusLine(o)+(o.agreedPrice!=null?'\nСогласованная стоимость: '+money(o.agreedPrice)+' ₽':'')+(o.dueDate?'\nСрок: '+esc(o.dueDate):''),kb([[btn('Открыть заявку','order:view:'+o.id)]]));delete o.customerUpdate;await save(orderKey(o.id),o);return true}catch{return false}
 }
 async function changeOrder(actor,id,patch,version){
 return orderLock(id,async()=>{if(await getOwner()!==actor)throw fail(403,'Доступ только мастеру.');
 const record=await store.getWithMetadata(orderKey(id),{type:'json'}),o=record?.data;if(!o)throw fail(404,'Заявка не найдена.');
 const rev=o.workshopVersion||0;if(version!==null&&version!==rev)throw fail(409,'Заявка изменена. Обновите её.');
 const fields=validatePatch(patch,o),changed=Object.keys(fields).filter(k=>fields[k]!==o[k]);if(!changed.length)return o;
 const publicChange=changed.some(k=>!['masterNote','masterArchived'].includes(k));const next={...o,...fields,workshopVersion:rev+1,updated:clock()};if(!['done','cancelled'].includes(next.status)){next.customerArchived=false;next.masterArchived=false;}
 if(publicChange){next.customerUpdate=true;await pending(id,true)}
 if(await getOwner()!==actor)throw fail(403,'Полномочия изменились.');
 const saved=await store.setJSON(orderKey(id),next,{onlyIfMatch:record.etag});if(!saved.modified)throw fail(409,'Заявка изменена. Обновите её.');
 if(publicChange)await sendCustomerUpdate(next);
 if(next.delivered&&!next.customerUpdate&&!next.ownerCancelNotice)await pending(id,false);
 return next
 })
 }
 async function sendCancellation(o){
 if(!o.ownerCancelNotice)return true;const owner=await getOwner();if(!owner)return false;
 try{await formatted(owner,'<b>Покупатель отменил заявку</b>\n\n№ <code>'+esc(o.id)+'</code>\n'+esc(o.name),kb([[{text:'Открыть заявку',web_app:{url:new URL('/workshop.html?order='+o.id,site).href}}]]));delete o.ownerCancelNotice;await save(orderKey(o.id),o);return true}catch{return false}
 }
 async function customerOrderAction(actor,id,action){
 return orderLock(id,async()=>{const record=await store.getWithMetadata(orderKey(id),{type:'json'}),o=record?.data;
 if(!o||o.userId!==actor)throw fail(404,'Заявка недоступна.');
 if(action==='cancel'&&o.status==='cancelled')return o;
 if(action==='cancel'&&!['new','accepted'].includes(o.status))throw fail(409,'Заявка уже в работе или согласована. Обсудите отмену с мастером.');
 if(action==='archive'&&!['done','cancelled'].includes(o.status))throw fail(409,'Сначала завершите или отмените заявку.');
 if(!['cancel','archive','restore'].includes(action))throw fail(400,'Неизвестное действие.');
 if(action==='archive'&&o.customerArchived||action==='restore'&&!o.customerArchived)return o;
 const next={...o,workshopVersion:(o.workshopVersion||0)+1};
 if(action==='cancel'){next.status='cancelled';next.updated=clock();next.ownerCancelNotice=true;next.customerUpdate=false;await pending(id,true)}else next.customerArchived=action==='archive';
 const saved=await store.setJSON(orderKey(id),next,{onlyIfMatch:record.etag});if(!saved.modified)throw fail(409,'Заявка изменилась. Обновите список.');
 if(action==='cancel'){if(!next.delivered)await notify(next);if(next.delivered)await sendCancellation(next);if(next.delivered&&!next.ownerCancelNotice&&!next.customerUpdate)await pending(id,false)}
 return next
 })
 }
 async function deliver(id){return orderLock(id,async()=>{const o=await get(orderKey(id));if(!o)return false;if(['mini-v6','whatsapp'].includes(o.source))await repairMini(o);if(!o.delivered&& !await notify(o))return false;if(!await sendCustomerUpdate(o)||!await sendCancellation(o))return false;await pending(id,false);return true})}
 let retrying=false;async function retry(){if(retrying)return;retrying=true;try{if(!await getOwner())return;let count=0;for(const id of (await get('pending')||[])){if(!await get(orderKey(id)))continue;await deliver(id);if(++count>=30)break}}finally{retrying=false}}
 return {retry,submitMini,miniStatus,changeOrder,customerOrderAction,handle(u){const id=String(u.callback_query?.from?.id||u.message?.from?.id||'unknown');const prev=locks.get(id)||Promise.resolve();const job=prev.catch(()=>{}).then(()=>process(u));locks.set(id,job);job.finally(()=>{if(locks.get(id)===job)locks.delete(id)}).catch(()=>{});return job},notify};
}
