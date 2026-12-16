import {randomUUID,randomBytes,createHash,timingSafeEqual} from 'node:crypto';
const now=()=>new Date().toISOString();
const clean=(v,n=500)=>String(v??'').trim().slice(0,n);
const kb=(rows)=>({inline_keyboard:rows});
const btn=(text,callback_data)=>({text,callback_data});
const menu=()=>kb([[btn('🪵 Каталог','categories')],[btn('✏️ Индивидуальный заказ','custom'),btn('💬 Задать вопрос','question')],[btn('📋 Мои заявки','orders'),btn('🚚 Доставка и оплата','help')]]);
const back=()=>kb([[btn('Отмена / меню','menu')]]);
const digest=s=>createHash('sha256').update(s).digest('hex');
const statusText={new:'Получена',accepted:'Принята',working:'В работе',done:'Выполнена'};
const equal=(a,b)=>{let x=Buffer.from(String(a)),y=Buffer.from(String(b));return x.length===y.length&&timingSafeEqual(x,y)};
const price=p=>Array.isArray(p.price)?p.price.join('–')+' ₽':typeof p.price==='number'?(p.priceFrom?'от ':'')+p.price+' ₽':'по договорённости';
export function createBot({store,catalog,telegram,ownerCode,site,clock=now}){
 const locks=new Map(),orderLocks=new Map();
 const get=(key)=>store.get(key,{type:'json'});
 async function save(key,obj){await store.setJSON(key,obj)}
 async function send(id,text,markup){return telegram('sendMessage',{chat_id:id,text,...markup?{reply_markup:markup}:{},link_preview_options:{is_disabled:true}})}
 async function home(id){const buttons=menu();if(await getOwner()===id)buttons.inline_keyboard.push([btn('Управление мастерской','admin')]);return send(id,'Вересник Shop\n\nАвторские изделия из можжевельника. Здесь можно выбрать работу, обсудить индивидуальный заказ или написать мастеру.',buttons)}
 async function getUser(id){return await get('user/'+id)||{step:'menu',draft:null,orders:[],lastUpdate:-1}}
 async function getOwner(){return (await get('owner'))?.id}
 const orderKey=id=>'order/'+id;
 const summary=o=>['Заявка №'+o.id,'Тип: '+({product:'Изделие',custom:'Индивидуальный заказ',question:'Вопрос'}[o.type]),...(o.items||[]).map(x=>x.title+' — '+x.qty+' шт. ('+x.price+')'),'Имя: '+o.name,'Город: '+(o.city||'не указан'),'Контакт: '+(o.contact||'через Telegram'),'Пожелания: '+(o.note||'Без дополнительных пожеланий')].join('\n');
 function ownerButtons(o){const rows=[];if(o.username)rows.push([{text:'Написать клиенту',url:'https://t.me/'+o.username}]);else rows.push([{text:'Профиль клиента',url:'tg://user?id='+o.userId}]);if(o.status==='new')rows.push([btn('Принять','status:'+o.id+':accepted')]);if(o.status==='accepted')rows.push([btn('В работу','status:'+o.id+':working')]);if(o.status==='working')rows.push([btn('Выполнено','status:'+o.id+':done')]);return kb(rows)}
 async function indexOrder(id){for(let i=0;i<8;i++){const r=await store.getWithMetadata('order-index',{type:'json'});const ids=new Set(r?.data||[]);ids.add(id);const w=await store.setJSON('order-index',[...ids],r?{onlyIfMatch:r.etag}:{onlyIfNew:true});if(w.modified)return}throw Error('index contention')}
 async function pending(id,add){for(let i=0;i<8;i++){const r=await store.getWithMetadata('pending',{type:'json'});const ids=new Set(r?.data||[]);if(add)ids.add(id);else ids.delete(id);const w=await store.setJSON('pending',[...ids],r?{onlyIfMatch:r.etag}:{onlyIfNew:true});if(w.modified)return}throw Error('pending contention')}
 async function notify(o){
  const owner=await getOwner();if(!owner)return false;
  if(o.delivered)return true;
  try{
   if(!o.notification){const m=await send(owner,'🟢 Новая заявка\n\n'+summary(o)+'\nTelegram ID: '+o.userId,ownerButtons(o));o.notification=m?.message_id||true;await save(orderKey(o.id),o);if(o.userId===owner)console.log('Shop self-order notification accepted by Telegram: '+o.id)}
   let i=o.photosSent||0;for(;i<(o.photos||[]).length;i++){await telegram('sendPhoto',{chat_id:owner,photo:o.photos[i],caption:'Заявка №'+o.id});o.photosSent=i+1;await save(orderKey(o.id),o)}
   o.delivered=true;await save(orderKey(o.id),o);await pending(o.id,false);return true
  }catch{return false}
 }
 async function page(id,n){const list=(await catalog()).filter(p=>!p.hidden&&p.id!=='any-idea');const pages=Math.max(1,Math.ceil(list.length/6));n=Math.max(0,Math.min(pages-1,n));const rows=list.slice(n*6,n*6+6).map(p=>[btn(p.title.slice(0,40)+' · '+price(p),'pick:'+p.id)]);rows.push([btn('‹','catalog:'+Math.max(0,n-1)),btn((n+1)+' / '+pages,'noop'),btn('›','catalog:'+Math.min(pages-1,n+1))],[{text:'Открыть сайт',url:site+'/#catalog'}],[btn('Меню','menu')]);await send(id,'Каталог изделий · страница '+(n+1)+' из '+pages,kb(rows))}
 async function categories(id){await send(id,'Каталог · выберите раздел',kb([[btn('Все изделия','browse:all:0')],[btn('Для дома','browse:home:0'),btn('Для бани','browse:bath:0')],[btn('Подарки','browse:gift:0')],[{text:'Смотреть весь каталог на сайте',url:site+'/#catalog'}],[btn('Главное меню','menu')]]))}
 async function browse(id,kind,n,q){const list=(await catalog()).filter(p=>!p.hidden&&p.id!=='any-idea'&&(kind==='all'||p.purposes===kind));if(!list.length)return send(id,'В этом разделе пока нет изделий.',kb([[btn('Разделы','categories')]]));n=Math.max(0,Math.min(list.length-1,n));const p=list[n];const caption=[p.title,price(p),p.availability==='ready'?'В наличии':p.availability==='order'?'Под заказ':'Наличие уточняется',clean(p.description,500),'Изделие '+(n+1)+' из '+list.length].filter(Boolean).join('\n');const markup=kb([[btn('Оформить заявку','quick:'+p.id)],[btn('‹','browse:'+kind+':'+Math.max(0,n-1)),btn((n+1)+' / '+list.length,'noop'),btn('›','browse:'+kind+':'+Math.min(list.length-1,n+1))],[btn('Разделы каталога','categories'),btn('Меню','menu')]]);const photo=p.photos?.[0];if(photo){const url=new URL(photo.startsWith('/')?photo:'/assets/'+photo,site).href;try{if(q?.message?.photo){await telegram('editMessageMedia',{chat_id:id,message_id:q.message.message_id,media:{type:'photo',media:url,caption},reply_markup:markup});return}await telegram('sendPhoto',{chat_id:id,photo:url,caption,reply_markup:markup});return}catch{}}await send(id,caption,markup)}
 function draft(type,from){return {id:randomUUID().replaceAll('-','').slice(0,16),type,items:[],name:clean([from.first_name,from.last_name].filter(Boolean).join(' '),100)||'Покупатель',username:/^[A-Za-z0-9_]{5,32}$/.test(from.username||'')?from.username:'',city:'',contact:'',note:'',photos:[]}}
 async function preview(id,s){s.step='preview';await save('user/'+id,s);await send(id,summary(s.draft)+'\nФото: '+s.draft.photos.length+'\n\nНажимая «Отправить заявку», вы разрешаете передать указанные данные и фотографии мастеру для связи по заказу.',kb([[btn('Отправить заявку','confirm:'+s.draft.id)],[btn('Добавить фото','photos'),btn('Уточнить детали','details')],[btn('Отмена','menu')]]))}
 async function process(u){
  const q=u.callback_query,m=u.message,from=q?.from||m?.from,chat=q?.message?.chat||m?.chat;if(!from||chat?.type!=='private'||String(chat.id)!==String(from.id))return;
  const id=String(from.id),key='user/'+id,s=await getUser(id),update=Number(u.update_id);
  if(!Number.isSafeInteger(update))return;
  if(update<=s.lastUpdate){if(q)await telegram('answerCallbackQuery',{callback_query_id:q.id}).catch(()=>{});return}
  const t=clean(m?.text,2000),a=q?.data||'';
  if(q)await telegram('answerCallbackQuery',{callback_query_id:q.id}).catch(()=>{});
  if(t.startsWith('/owner ')){
   if(!ownerCode||!equal(t.slice(7).trim(),ownerCode)){await send(id,'Неверный код подключения.');}
   else{const existing=await getOwner();if(existing===id)await send(id,'Вы уже подключены как мастер.');else if(existing)await send(id,'Мастер уже подключён.');else{const r=await store.setJSON('owner',{id,at:clock()},{onlyIfNew:true});await send(id,r.modified?'Мастер подключён. Новые заявки будут поступать сюда.':'Мастер уже подключён.')}}
  }else if(a==='admin'||t==='/admin'){if(await getOwner()===id){await send(id,'Управление мастерской',kb([[btn('Все заявки','admin:orders')],[btn('Передать управление','admin:transfer')],[btn('Меню покупателя','menu')]]))}}
  else if(a==='admin:orders'){if(await getOwner()===id){const ids=(await get('order-index')||[]).slice(-20).reverse();const rows=[];for(const oid of ids){const o=await get(orderKey(oid));if(o)rows.push([btn((statusText[o.status]||o.status)+' · '+o.name.slice(0,25)+' · '+oid.slice(0,6),'admin:view:'+oid)])}rows.push([btn('Назад','admin')]);await send(id,ids.length?'Последние заявки мастерской':'Новых заявок пока нет.',kb(rows))}}
  else if(a.startsWith('admin:view:')){if(await getOwner()===id){const oid=a.slice(11);if(/^[a-f0-9]{16}$/.test(oid)){const o=await get(orderKey(oid));if(o)await send(id,summary(o)+'\nСтатус: '+statusText[o.status],ownerButtons(o))}}}
  else if(a==='admin:transfer'){if(await getOwner()===id)await send(id,'Передача управления: новый мастер получит доступ ко всем заявкам, а ваш аккаунт потеряет права мастера. Создать одноразовую ссылку на 15 минут?',kb([[btn('Создать ссылку','admin:transfer:confirm')],[btn('Отмена','admin')]]))}
  else if(a==='admin:transfer:confirm'){const owner=await store.getWithMetadata('owner',{type:'json'});if(owner?.data.id===id){const code=randomBytes(24).toString('hex');const r=await store.setJSON('owner',{...owner.data,transfer:{hash:digest(code),expires:Date.now()+900000}},{onlyIfMatch:owner.etag});if(r.modified)await send(id,'Перешлите ссылку только новому мастеру. Она действует 15 минут.\nhttps://t.me/VeresnikShopBot?start=transfer_'+code,kb([[btn('Отменить передачу','admin:transfer:cancel')]]))}}
  else if(a==='admin:transfer:cancel'){const owner=await store.getWithMetadata('owner',{type:'json'});if(owner?.data.id===id){const {transfer,...rest}=owner.data;await store.setJSON('owner',rest,{onlyIfMatch:owner.etag});await send(id,'Передача отменена.')}}
  else if(/^\/start transfer_[a-f0-9]{48}$/.test(t)){const owner=await store.getWithMetadata('owner',{type:'json'});const tr=owner?.data.transfer;if(owner?.data.id!==id&&tr&&tr.expires>Date.now()&&equal(tr.hash,digest(t.slice(16)))){await send(id,'Подтвердите получение прав мастера. Вам будут доступны заявки покупателей.',kb([[btn('Стать мастером','claim:'+t.slice(16))],[btn('Отмена','menu')]]))}else await send(id,'Ссылка недействительна или истекла.',menu())}
  else if(/^claim:[a-f0-9]{48}$/.test(a)){const owner=await store.getWithMetadata('owner',{type:'json'});const tr=owner?.data.transfer;if(owner?.data.id!==id&&tr&&tr.expires>Date.now()&&equal(tr.hash,digest(a.slice(6)))){const result=await store.setJSON('owner',{id,at:clock()},{onlyIfMatch:owner.etag});if(result.modified){await send(id,'Вы подключены как мастер. Новые заявки будут поступать сюда.');await send(owner.data.id,'Управление передано новому мастеру. Ваши права мастера отключены.').catch(()=>{});await home(id)}}}
  else if(t==='/pending'&&(await getOwner())===id){await retry();await send(id,'Повторная передача ожидающих заявок выполнена.');}
  else if(t==='/owner'){await send(id,(await getOwner())===id?'Вы подключены как мастер.':'Для подключения нужен личный код владельца.')}
  else if(a.startsWith('status:')){
   if(await getOwner()===id){const [,oid,next]=a.split(':');if(/^[a-f0-9]{16}$/.test(oid)){await orderLock(oid,async()=>{let o=await get(orderKey(oid));if(o&&({new:'accepted',accepted:'working',working:'done'}[o.status]===next)){o.status=next;o.updated=clock();await save(orderKey(oid),o);await send(id,'Заявка №'+oid+': '+statusText[next],ownerButtons(o));await send(o.userId,'Заявка №'+oid+': '+statusText[next]).catch(()=>{})}})} }
  }else if(/^\/start order_[a-f0-9]{32}$/.test(t)){const code=t.slice(13);const stableId=code.slice(0,16);const previousOrder=await get(orderKey(stableId));if(previousOrder?.userId===id){await send(id,'Эта подборка уже оформлена: №'+stableId,menu());s.lastUpdate=update;await save(key,s);return}if(s.draft?.id===stableId){await send(id,'Подборка уже загружена. Продолжите оформление или отмените его.',back());s.lastUpdate=update;await save(key,s);return}const record=await store.getWithMetadata('draft/'+code,{type:'json'});const data=record?.data;if(!data||Date.now()>data.expires||data.claimed&&data.claimed!==id){await send(id,'Ссылка устарела. Соберите подборку заново на сайте.',menu())}else{const list=await catalog();const items=data.items.map(x=>{const p=list.find(p=>p.id===x.id&&!p.hidden);return p?{id:p.id,title:p.title,qty:x.qty,price:price(p)}:null});if(items.some(x=>!x)){await send(id,'Некоторые изделия больше недоступны. Проверьте каталог.',menu())}else{const claim=await store.setJSON('draft/'+code,{...data,claimed:id},{onlyIfMatch:record.etag});if(!claim.modified){await send(id,'Ссылка уже использована. Попробуйте снова.',menu())}else{s.draft=draft('product',from);s.draft.id=stableId;s.draft.items=items;s.draft.contact='Telegram';await preview(id,s)}}}}
  else if(t.startsWith('/start')||t==='/menu'||a==='menu'){s.draft=null;s.step='menu';await home(id)}
  else if(a==='categories'){await categories(id)}
  else if(/^browse:(all|home|bath|gift):\d+$/.test(a)){const [,kind,n]=a.split(':');await browse(id,kind,Number(n),q)}
  else if(a.startsWith('quick:')){const p=(await catalog()).find(p=>!p.hidden&&p.id!=='any-idea'&&p.id===a.slice(6));if(p){s.draft=draft('product',from);s.draft.items=[{id:p.id,title:p.title,price:price(p),qty:1}];s.draft.contact='Telegram';await preview(id,s)}}
  else if(a==='details'&&s.draft&&s.step==='preview'){s.step=s.draft.type==='product'&&s.draft.items.length===1?'qty':'note';await send(id,s.step==='qty'?'Сколько изделий нужно? Введите число от 1 до 99.':'Напишите пожелания.',back())}
  else if(a==='skipcity'&&s.draft&&s.step==='city'){s.step='contact';await send(id,'Как с вами связаться?',kb([[btn('Через Telegram','tgcontact')],[btn('Отмена','menu')]]))}
  else if(a==='tgcontact'&&s.draft&&s.step==='contact'){s.draft.contact='Telegram';await preview(id,s)}
  else if(a.startsWith('catalog:')){await page(id,Number(a.split(':')[1])||0)}
  else if(a.startsWith('pick:')){
   const p=(await catalog()).find(p=>!p.hidden&&p.id!=='any-idea'&&p.id===a.slice(5));if(!p){await send(id,'Изделие недоступно. Откройте каталог.',menu())}else{const d=draft('product',from);d.items=[{id:p.id,title:p.title,price:price(p),qty:1}];s.draft=d;s.step='qty';const photo=p.photos?.[0];if(photo){const url=new URL(photo.startsWith('/')?photo:'/assets/'+photo,site).href;await telegram('sendPhoto',{chat_id:id,photo:url,caption:clean(p.title+'\n'+price(p)+'\n'+(p.description||''),900)}).catch(()=>{})}await send(id,p.title+'\nСколько изделий нужно? Введите число от 1 до 99.',back())}
  }else if(a==='custom'||a==='question'){s.draft=draft(a,from);s.step='note';await send(id,a==='custom'?'Опишите изделие, размер и пожелания.':'Напишите ваш вопрос мастеру.',back())}
  else if(a==='help'){await send(id,'Изделия изготавливаются вручную. Наличие, окончательная стоимость, оплата и доставка согласовываются с мастером индивидуально. Онлайн-оплаты нет.',menu())}
  else if(a==='orders'){const list=[];for(const oid of s.orders.slice(-10).reverse()){const o=await get(orderKey(oid));if(o&&o.userId===id)list.push('№'+oid+' · '+statusText[o.status]+(o.delivered?'':' · ожидает передачи мастеру'))}await send(id,list.length?list.join('\n'):'У вас пока нет заявок.',menu())}
  else if(a==='photos'&&s.draft){s.step='photo';await send(id,'Пришлите до 5 фотографий по одной. Когда закончите, нажмите «Готово».',kb([[btn('Готово','preview')],[btn('Отмена','menu')]]))}
  else if(a==='preview'&&s.draft){await preview(id,s)}
  else if(a.startsWith('confirm:')){
   const oid=a.slice(8);if(s.draft&&s.step==='preview'&&s.draft.id===oid){let o=await get(orderKey(oid));if(!o){await pending(oid,true);o={...s.draft,userId:id,status:'new',created:clock(),delivered:false,photosSent:0};let result=await store.setJSON(orderKey(oid),o,{onlyIfNew:true});if(!result.modified)o=await get(orderKey(oid))}
    if(o.userId!==id)throw Error('order owner mismatch');await indexOrder(oid);if(!s.orders.includes(oid))s.orders.push(oid);s.draft=null;s.step='menu';await save(key,s);const sent=await deliver(o.id);await send(id,'Заявка №'+oid+' сохранена. '+(sent?'Мастер получил уведомление.':'Уведомление ожидает передачи мастеру. Сохраните номер заявки.'),menu())
   }else if(s.orders.includes(oid)){await send(id,'Заявка №'+oid+' уже оформлена.',menu())}
  }else if(s.draft&&s.step==='qty'&&t){const qty=Number(t);if(!/^\d{1,2}$/.test(t)||qty<1||qty>99)await send(id,'Введите целое число от 1 до 99.',back());else{s.draft.items[0].qty=qty;s.step='note';await send(id,'Укажите желаемые размеры и пожелания. Если всё подходит, напишите «Без изменений».',back())}}
  else if(s.draft&&s.step==='note'&&t){s.draft.note=t;if(s.draft.type!=='product'){s.draft.contact='Telegram';await preview(id,s)}else{s.step='city';await send(id,'Ваш город (необязательно).',kb([[btn('Пропустить','skipcity')],[btn('Отмена','menu')]]))}}
  else if(s.draft&&s.step==='city'&&t){s.draft.city=clean(t,120);s.step='contact';await send(id,'Как с вами связаться? Можно указать телефон.',kb([[btn('Через Telegram','tgcontact')],[btn('Отмена','menu')]]))}
  else if(s.draft&&s.step==='contact'&&(t||m?.contact)){s.draft.contact=clean(m?.contact?.phone_number||t,150);await preview(id,s)}
  else if(s.draft&&s.step==='photo'&&m?.photo?.length){if(s.draft.photos.length<5)s.draft.photos.push(m.photo.at(-1).file_id);await send(id,'Фото: '+s.draft.photos.length+' / 5',kb([[btn('Готово','preview')]]))}
  else if(a==='noop'){}
  else if(s.step==='menu')await home(id);
  else await send(id,'Продолжите оформление или нажмите «Отмена».',back());
  s.lastUpdate=update;await save(key,s)
 }
 function orderLock(id,fn){const prev=orderLocks.get(id)||Promise.resolve();const j=prev.catch(()=>{}).then(fn);orderLocks.set(id,j);j.finally(()=>{if(orderLocks.get(id)===j)orderLocks.delete(id)}).catch(()=>{});return j}
 async function deliver(id){return orderLock(id,async()=>{const o=await get(orderKey(id));if(!o)return false;if(o.delivered){await pending(id,false);return true}return notify(o)})}
 let retrying=false;async function retry(){if(retrying)return;retrying=true;try{if(!await getOwner())return;let count=0;for(const id of (await get('pending')||[])){if(!await get(orderKey(id)))continue;await deliver(id);if(++count>=30)break}}finally{retrying=false}}
 return {retry,handle(u){const id=String(u.callback_query?.from?.id||u.message?.from?.id||'unknown');const prev=locks.get(id)||Promise.resolve();const job=prev.catch(()=>{}).then(()=>process(u));locks.set(id,job);job.finally(()=>{if(locks.get(id)===job)locks.delete(id)}).catch(()=>{});return job},notify};
}
