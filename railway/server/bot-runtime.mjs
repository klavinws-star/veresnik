import fs from 'node:fs/promises';
import {timingSafeEqual,randomBytes} from 'node:crypto';
import {createBot} from './bot-core.mjs';
import seed from './seed.json' with {type:'json'};
import {base,getStore} from '../store.mjs';
const token=process.env.BOT_TOKEN||'',secret=process.env.BOT_WEBHOOK_SECRET||'',ownerCode=process.env.BOT_OWNER_CODE||'';
const enabled=/^\d{5,20}:[A-Za-z0-9_-]{30,}$/.test(token)&&/^[A-Za-z0-9_-]{32,256}$/.test(secret)&&ownerCode.length>=20;
const safeEqual=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y)};
async function telegram(method,args){const r=await fetch('https://api.telegram.org/bot'+token+'/'+method,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(10000)});const result=await r.json();if(!r.ok||!result.ok)throw new Error('Telegram API '+method+' failed: '+r.status);return result.result}
const store=getStore({name:'veresnik-bot-v1'});const catalog=async()=>((await getStore({name:'veresnik-catalog-v1'}).get('current',{type:'json'}))||seed).products;
const bot=enabled?createBot({store,catalog,telegram,ownerCode,site:base}):null;let active=false;
export async function botWebhook(req){
 if(!bot)return new Response(null,{status:404});
 if(req.method!=='POST')return new Response(null,{status:405});
 if(!safeEqual(req.headers.get('x-telegram-bot-api-secret-token'),secret))return new Response(null,{status:403});
 try{await bot.handle(await req.json());return new Response('ok',{status:200})}
 catch{console.error('bot update processing failed');return new Response(null,{status:503})}
}
export async function startBot(){
 if(!bot){console.log('Telegram bot disabled or incomplete configuration');return}
 try{
  const me=await telegram('getMe',{});if(me.username?.toLowerCase()!=='veresnikshopbot'){console.error('Unexpected Telegram bot username; activation stopped');return}
  await telegram('setMyName',{name:'Вересник | Мастерская'});
  try{const form=new FormData();form.append('photo',JSON.stringify({type:'static',photo:'attach://avatar'}));form.append('avatar',new Blob([await fs.readFile(new URL('./bot-avatar.jpg',import.meta.url))],{type:'image/jpeg'}),'veresnik.jpg');if(!await store.get('profile-v3',{type:'json'})){const r=await fetch('https://api.telegram.org/bot'+token+'/setMyProfilePhoto',{method:'POST',body:form,signal:AbortSignal.timeout(15000)});const j=await r.json();if(j.ok){await store.setJSON('profile-v3',{applied:true});console.log('Telegram profile photo updated')}else console.log('Telegram profile photo rejected: '+r.status)}}catch{console.log('Telegram profile photo update failed')}
  await telegram('setMyCommands',{commands:[{command:'start',description:'Главное меню'},{command:'menu',description:'Открыть меню'},{command:'catalog',description:'Каталог изделий'},{command:'search',description:'Поиск по названию'}]});
  await telegram('setMyDescription',{description:'Мастерская «Вересник». Выберите изделие из можжевельника или оформите индивидуальную заявку мастеру.'});
  await telegram('setMyShortDescription',{short_description:'Изделия из можжевельника · каталог и заявки мастеру'});
  await telegram('setWebhook',{url:base+'/api/telegram/webhook',secret_token:secret,max_connections:1,allowed_updates:['message','callback_query']});
  active=true;console.log('Telegram webhook configured for @'+me.username);try{await telegram('setChatMenuButton',{menu_button:{type:'web_app',text:'Магазин',web_app:{url:base+'/mini-shop.html'}}});console.log('Telegram mini shop menu enabled')}catch{console.error('Telegram mini shop menu setup failed')}
  const tick=()=>bot.retry().catch(()=>console.error('bot retry failed'));setInterval(tick,60000).unref();tick();
 }catch{console.error('Telegram bot activation failed')}
}

const rates=new Map();let globalMinute=0,globalCount=0;
function allow(ip){const minute=Math.floor(Date.now()/60000);if(globalMinute!==minute){globalMinute=minute;globalCount=0;rates.clear()}const count=rates.get(ip)||0;if(count>=5||globalCount>=80)return false;rates.set(ip,count+1);globalCount++;return true}
export async function botDraft(req,{ip}={}){
 const ready=active&&!!(await store.get('owner',{type:'json'}));
 if(req.method==='GET')return Response.json({ready},{headers:{'Cache-Control':'no-store'}});
 if(req.method!=='POST')return new Response(null,{status:405});
 if(!ready)return Response.json({error:'Бот пока не подключён'},{status:503});
 if(req.headers.get('origin')!==base)return new Response(null,{status:403});
 if(!allow(ip||'unknown'))return new Response(null,{status:429});
 try{
 const raw=await req.text();if(raw.length>4096)return new Response(null,{status:413});
 const {items}=JSON.parse(raw);if(!Array.isArray(items)||items.length<1||items.length>16)return new Response(null,{status:400});
 const ids=new Set(),list=await catalog();for(const x of items){if(!x||typeof x.id!=='string'||ids.has(x.id)||!Number.isInteger(x.qty)||x.qty<1||x.qty>99||!list.some(p=>p.id===x.id&&!p.hidden))return new Response(null,{status:400});ids.add(x.id)}
 const id=randomBytes(16).toString('hex');await store.setJSON('draft/'+id,{items:items.map(({id,qty})=>({id,qty})),expires:Date.now()+30*60000},{onlyIfNew:true});
 return Response.json({url:'https://t.me/VeresnikShopBot?start=order_'+id},{headers:{'Cache-Control':'no-store'}});
 }catch{return new Response(null,{status:503})}
}
