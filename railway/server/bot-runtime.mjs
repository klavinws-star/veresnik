import {isShopOrigin} from './shop-origin.mjs';
import {createMiniWorkshop} from './mini-workshop.mjs';
import {createMiniProfile} from './mini-profile.mjs';
import {createMiniCheckout} from './mini-checkout.mjs';
import {timingSafeEqual,randomBytes} from 'node:crypto';
import {createBot} from './bot-core.mjs';
import seed from './seed.json' with {type:'json'};
import {base,getStore} from '../store.mjs';
const token=process.env.BOT_TOKEN||'',secret=process.env.BOT_WEBHOOK_SECRET||'',ownerCode=process.env.BOT_OWNER_CODE||'';
const enabled=/^\d{5,20}:[A-Za-z0-9_-]{30,}$/.test(token)&&/^[A-Za-z0-9_-]{32,256}$/.test(secret)&&ownerCode.length>=20;
const safeEqual=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
async function telegram(method,args){let body,headers={};if(Buffer.isBuffer(args.photo)){body=new FormData();for(const [k,v] of Object.entries(args)){if(k==='photo')body.append(k,new Blob([v],{type:'image/jpeg'}),'sketch.jpg');else body.append(k,String(v))}}else{body=JSON.stringify(args);headers={'Content-Type':'application/json'}}const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers,body,signal:AbortSignal.timeout(10000)});const result=await r.json();if(!r.ok||!result.ok)throw Object.assign(new Error('Telegram API '+method+' failed: '+r.status),{code:/message is not modified/i.test(result.description||'')?'NOT_MODIFIED':'TELEGRAM_ERROR'});return result.result}
const store=getStore({name:'veresnik-bot-v1'});const catalog=async()=>((await getStore({name:'veresnik-catalog-v1'}).get('current',{type:'json',fresh:true}))||seed).products;
const bot=enabled?createBot({store,catalog,telegram,ownerCode,site:base,welcomePhoto:'/assets/bot-welcome.jpg'}):null;let active=enabled && base==="https://veresnik.netlify.app";
export async function botWebhook(req){
 if(!bot)return new Response(null,{status:404});
 if(req.method!=='POST')return new Response(null,{status:405});
 if(!safeEqual(req.headers.get('x-telegram-bot-api-secret-token'),secret))return new Response(null,{status:403});
 try{await bot.handle(await req.json());return new Response('ok',{status:200})}
 catch(e){
 const reason=/^Telegram API [a-zA-Z]+ failed: [0-9]+$/.test(e.message)?e.message:e.name;
 if(/^Telegram API send(Message|Photo) failed: 403$/.test(reason))return new Response('ok',{status:200});
 console.error('bot update processing failed',reason);
 await store.setJSON('health/last-error',{reason,at:Date.now(),line:e.stack?.match(/telegram[.]mjs:([0-9]+)/)?.[1]}).catch(()=>{});
 return new Response(null,{status:503})}
}
let starting=false,retryTimer,deliveryTimer;
export async function startBot(){
 if(!bot){console.log('Telegram bot disabled or incomplete configuration');return}
 if(starting||active)return;starting=true;
 try{
  const me=await telegram('getMe',{});if(me.username?.toLowerCase()!=='veresnikshopbot'){console.error('Unexpected Telegram bot username; activation stopped');return}
  await telegram('setWebhook',{url:base+'/api/telegram/webhook',secret_token:secret,max_connections:1,allowed_updates:['message','callback_query']});
  active=true;console.log('Telegram webhook configured for @'+me.username);
  const tick=()=>bot.retry().catch(()=>console.error('bot retry failed'));if(!deliveryTimer){deliveryTimer=setInterval(tick,60000);deliveryTimer.unref()}tick();
  const optional=[['setChatMenuButton',{menu_button:{type:'web_app',text:'Магазин',web_app:{url:base+'/mini-shop.html'}}}],['setMyName',{name:'Вересник | Мастерская'}],['setMyCommands',{commands:[{command:'start',description:'Главное меню'},{command:'menu',description:'Открыть меню'},{command:'catalog',description:'Каталог изделий'},{command:'search',description:'Поиск по названию'},{command:'orders',description:'Мои заявки'}]}],['setMyDescription',{description:'Мастерская «Вересник». Выберите изделие из можжевельника или оформите индивидуальную заявку мастеру.'}],['setMyShortDescription',{short_description:'Изделия из можжевельника · каталог и заявки мастеру'}]];
  for(const [method,args] of optional)try{await telegram(method,args)}catch{console.error('Telegram optional profile action failed: '+method)}
 }catch{console.error('Telegram bot activation failed; retry scheduled');clearTimeout(retryTimer);retryTimer=setTimeout(startBot,60000);retryTimer.unref()}finally{starting=false}
}

const rates=new Map();let globalMinute=0,globalCount=0;
function allow(ip){const minute=Math.floor(Date.now()/60000);if(globalMinute!==minute){globalMinute=minute;globalCount=0;rates.clear()}const count=rates.get(ip)||0;if(count>=5||globalCount>=80)return false;rates.set(ip,count+1);globalCount++;return true}
export async function botDraft(req,{ip}={}){
 const ready=active&&!!(await store.get('owner',{type:'json'}));
 if(req.method==='GET')return Response.json({ready},{headers:{'Cache-Control':'no-store'}});
 if(req.method!=='POST')return new Response(null,{status:405});
 if(!ready)return Response.json({error:'Бот пока не подключён'},{status:503});
 if(!isShopOrigin(req,base))return new Response(null,{status:403});
 if(!allow(ip||'unknown'))return new Response(null,{status:429});
 try{
 const raw=await req.text();if(raw.length>4096)return new Response(null,{status:413});
 const {items,note=''}=JSON.parse(raw);if(typeof note!=='string'||note.length>1000||!Array.isArray(items)||(!items.length&&!note.trim())||items.length>16)return new Response(null,{status:400});
 const ids=new Set(),list=await catalog();for(const x of items){if(!x||typeof x.id!=='string'||ids.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99||!list.some(p=>p.id===x.id&&!p.hidden&&p.id!=='any-idea'))return new Response(null,{status:400});ids.add(x.id)}
 const id=randomBytes(16).toString('hex');await store.setJSON('draft/'+id,{items:items.map(({id,qty})=>({id,qty})),note:note.trim(),expires:Date.now()+30*60000},{onlyIfNew:true});
 return Response.json({url:'https://t.me/VeresnikShopBot?start=order_'+id},{headers:{'Cache-Control':'no-store'}});
 }catch{return new Response(null,{status:503})}
}

const miniRates=new Map();let miniMinute=-1,miniGlobal=0;
function allowMini(user,ip){const minute=Math.floor(Date.now()/60000);if(minute!==miniMinute){miniRates.clear();miniGlobal=0;miniMinute=minute}const k='u:'+user,ik='i:'+(ip||'unknown'),n=miniRates.get(k)||0,m=miniRates.get(ik)||0;if(n>=20||m>=50||miniGlobal>=200)return false;miniRates.set(k,n+1);miniRates.set(ik,m+1);miniGlobal++;return true}
export const miniCheckout=createMiniCheckout({token,site:base,catalog,bot,ready:async()=>active&&!!(await store.get('owner',{type:'json'})),allow:allowMini});

export const miniProfile=createMiniProfile({store,token,site:base,catalog,allow:allowMini,bot});

async function downloadPhoto(fileId){
 const f=await telegram('getFile',{file_id:fileId});
 if(!f?.file_path||!/^photos\/[A-Za-z0-9_.-]+$/.test(f.file_path)||f.file_size>5000000)throw Error('Photo unavailable');
 const response=await fetch('https://api.telegram.org/file/bot'+token+'/'+f.file_path,{signal:AbortSignal.timeout(15000),redirect:'error'});
 if(!response.ok||!response.body)throw Error('Photo unavailable');
 const chunks=[];let n=0;for await(const part of response.body){n+=part.length;if(n>5000000)throw Error('Photo too large');chunks.push(part)}
 return Buffer.concat(chunks)
}
export const miniWorkshop=createMiniWorkshop({store,token,site:base,bot,allow:allowMini,downloadPhoto});

export async function retryDelivery(){if(active && bot) await bot.retry()}
