import {isShopOrigin} from './shop-origin.mjs';
import {createHmac,createHash,timingSafeEqual} from 'node:crypto';
import jpeg from 'jpeg-js';
import rules from '../public/catalog-search.js';
const fail=(status,message)=>Object.assign(new Error(message),{status});
const hash=v=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
const text=(v,max)=>{if(v==null)return '';if(typeof v!=='string'||v.length>max)throw fail(400,'Проверьте длину полей.');return v.trim()};
const requestId=v=>{if(typeof v!=='string'||!/^[a-f0-9]{32}$/.test(v))throw fail(400,'Некорректный номер операции.');return v};
export function verifyInitData(raw,token,now=Date.now()){
 if(typeof raw!=='string'||raw.length>8192||!token)throw fail(401,'Откройте магазин из Telegram.');
 const p=new URLSearchParams(raw),seen=new Set();for(const [k] of p){if(seen.has(k))throw fail(401,'Некорректная авторизация.');seen.add(k)}
 const signature=p.get('hash')||'';if(!/^[a-f0-9]{64}$/i.test(signature))throw fail(401,'Некорректная авторизация.');
 p.delete('hash');const data=[...p].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,v])=>k+'='+v).join('\n');
 const key=createHmac('sha256','WebAppData').update(token).digest(),expected=createHmac('sha256',key).update(data).digest();
 if(!timingSafeEqual(expected,Buffer.from(signature,'hex')))throw fail(401,'Некорректная авторизация.');
 const date=Number(p.get('auth_date')),age=now/1000-date;if(!Number.isSafeInteger(date)||age< -60||age>3600)throw fail(401,'Сессия истекла. Откройте магазин заново.');
 let user;try{user=JSON.parse(p.get('user'))}catch{throw fail(401,'Нет данных пользователя.')}
 if(!Number.isSafeInteger(user?.id)||user.id<=0||user.is_bot)throw fail(401,'Нет данных пользователя.');
 return {id:String(user.id),name:[user.first_name,user.last_name].filter(x=>typeof x==='string').join(' ').slice(0,100)||'Покупатель',username:/^[A-Za-z0-9_]{5,32}$/.test(user.username||'')?user.username:''};
}
function itemsOf(v){if(!Array.isArray(v)||v.length<1||v.length>16)throw fail(400,'Выберите от 1 до 16 изделий.');const ids=new Set();return v.map(x=>{if(!x||typeof x.id!=='string'||x.id.length>80||ids.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99)throw fail(400,'Проверьте состав подборки.');ids.add(x.id);return {id:x.id,qty:x.qty}})}
const fmt=n=>new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n);
export function makeQuote(list,items){
 let lo=0,hi=0,open=false,unknown=false;
 const lines=items.map(x=>{const p=list.find(p=>p.id===x.id&&!p.hidden&&p.id!=='any-idea');if(!p)throw fail(409,'Изделие больше недоступно. Обновите каталог.');
 const b=rules.bounds(p);if(b){lo+=b.lo*x.qty;hi+=b.hi*x.qty;open||=b.open}else unknown=true;
 const price=b?(b.open?'от ':'')+fmt(b.lo)+(b.hi!==b.lo?' – '+fmt(b.hi):'')+' ₽':'по договорённости';
 return {...x,title:String(p.title).slice(0,150),price,sizes:(p.sizeRows||[]).map(r=>[r.label,r.value].filter(Boolean).join(': ')).join(' · ').slice(0,300),availability:p.availability||'ask',subtotal:b?(b.open?'от ':'')+fmt(b.lo*x.qty)+(b.hi!==b.lo?' – '+fmt(b.hi*x.qty):'')+' ₽':'уточняется'};
 });
 const total=lo||hi?(open?'от ':'')+fmt(lo)+(hi!==lo?' – '+fmt(hi):'')+' ₽'+(unknown?' + уточнить':''):unknown?'По договорённости':'0 ₽';
 return {lines,total,version:hash({lines,total})};
}
function attachments(v){
 if(v==null)return [];if(!Array.isArray(v)||v.length>3)throw fail(400,'Можно приложить до трёх фотографий.');
 return v.map(s=>{if(typeof s!=='string'||s.length>480000||!/^[A-Za-z0-9+/]+={0,2}$/.test(s))throw fail(400,'Некорректное фото.');
 try{const input=Buffer.from(s,'base64');if(input.length>350000||input[0]!==255||input[1]!==216)throw Error();const decoded=jpeg.decode(input,{useTArray:true,maxResolutionInMP:2,maxMemoryUsageInMB:32,tolerantDecoding:false});if(decoded.width<1||decoded.height<1||decoded.width>1200||decoded.height>1200)throw Error();const output=jpeg.encode(decoded,78).data;if(output.length>400000)throw Error();return Buffer.from(output).toString('base64')}catch{throw fail(400,'Фото не удалось обработать. Выберите другое изображение.')}
 });
}
export function createMiniCheckout({token,site,catalog,bot,ready,allow,clock=()=>Date.now()}){
 const response=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store'}});
 return async(req,{ip}={})=>{
  if(req.method!=='POST')return response({error:'Метод недоступен.'},405);
  if(!isShopOrigin(req,site))return response({error:'Недопустимый источник.'},403);
  try{
   const raw=await req.text();if(raw.length>1950000)throw fail(413,'Слишком большой объём фотографий.');
   let body;try{body=JSON.parse(raw)}catch{throw fail(400,'Некорректные данные.')}
   if(!body||typeof body!=='object'||Array.isArray(body))throw fail(400,'Некорректные данные.');
   const user=verifyInitData(body.initData,token,clock());
   if(!allow(user.id,ip))throw fail(429,'Слишком много запросов. Попробуйте чуть позже.');
   if(!bot)throw fail(503,'Приём заявок временно недоступен. Попробуйте снова.');
   if(body.action==='identity')return response({name:user.name,account:user.id});
   if(body.action==='status'){const found=await bot.miniStatus(user.id,requestId(body.requestId));if(!found)return response({order:null});const {fingerprint:_,...receipt}=found;return response({order:receipt});}
   const items=itemsOf(body.items);
   if(body.action==='quote')return response(makeQuote(await catalog(),items));
   if(body.action!=='submit')throw fail(400,'Неизвестное действие.');
   const rid=requestId(body.requestId);
   if(body.consent!==true)throw fail(400,'Подтвердите согласие на передачу данных мастеру.');
   const delivery=body.delivery;if(!['agree','pickup','delivery'].includes(delivery))throw fail(400,'Выберите способ получения.');
   const fields={contact:text(body.contact,150)||'Telegram',city:text(body.city,120),note:text(body.note,1000),dimensions:text(body.dimensions,300),delivery};
   if(typeof body.quoteVersion!=='string'||!/^[a-f0-9]{64}$/.test(body.quoteVersion))throw fail(400,'Проверьте стоимость заявки.');
   const miniPhotos=attachments(body.photos);
   const fingerprint=hash({items,fields,miniPhotos,quoteVersion:body.quoteVersion});
   const previous=await bot.miniStatus(user.id,rid);
   if(previous){if(previous.fingerprint!==fingerprint)throw fail(409,'Эта операция уже сохранена. Откройте её результат.');const {fingerprint:_,...receipt}=previous;return response({order:receipt})}
   if(!await ready())throw fail(503,'Приём заявок временно недоступен. Попробуйте снова.');
   const quote=makeQuote(await catalog(),items);if(body.quoteVersion!==quote.version)return response({error:'Каталог изменился. Проверьте новую стоимость.',quote},409);
   const order=await bot.submitMini({user,requestId:rid,fingerprint,items:quote.lines,...fields,miniPhotos,total:quote.total});
   const {fingerprint:_,...receipt}=order;return response({order:receipt});
  }catch(e){if(e.status)return response({error:e.message},e.status);console.error('mini checkout failed');return response({error:'Не удалось обработать запрос. Повторите попытку.'},503)}
 };
}
