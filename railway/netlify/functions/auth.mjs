import {editorAccess} from '../../server/editor-access-live.mjs';
import {getStore} from '../../store.mjs';
import {createHash} from 'node:crypto';
import {authenticated,sameOrigin,verifyPassword,session,json,fail,body} from '../../server/core.mjs';
export default async(req,context)=>{try{
 const configured=!!process.env.VERESNIK_PASSWORD_HASH&&process.env.VERESNIK_SESSION_SECRET?.length>=32;
 if(req.method==='GET'){if(req.headers.has('x-veresnik-telegram'))return json({configured:true,authenticated:await editorAccess.authorized(req)});return json({configured,authenticated:configured&&authenticated(req)})}
 if(!sameOrigin(req))return fail('Недопустимый источник запроса.',403);
 const secure=new URL(req.url).protocol==='https:'?'; Secure':'';
 if(req.method==='DELETE')return json({ok:true},200,{'Set-Cookie':'veresnik_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'+secure});
 if(req.method!=='POST')return fail('Метод не поддерживается.',405);
 if(!configured)return fail('Ещё не настроен пароль редактора.',503);
 const store=getStore({name:'veresnik-auth-v1',consistency:'strong'}),key=createHash('sha256').update(String(context.ip||'unknown')).digest('hex');
 // Atomic bounded login budget; concurrent requests cannot bypass the limit.
 let allowed=false;for(let i=0;i<5;i++){const old=await store.getWithMetadata(key,{type:'json'});const d=old?.data;const fresh=!d||d.until<Date.now();if(!fresh&&d.count>=8)return fail('Слишком много попыток. Попробуйте через 15 минут.',429);const next={count:fresh?1:d.count+1,until:fresh?Date.now()+900000:d.until};const r=await store.setJSON(key,next,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(r.modified){allowed=true;break;}}
 if(!allowed)return fail('Повторите вход немного позже.',429);
 const input=await body(req,2048);if(typeof input.password!=='string'||!verifyPassword(input.password,process.env.VERESNIK_PASSWORD_HASH))return fail('Неверный пароль.',401);
 return json({authenticated:true},200,{'Set-Cookie':`veresnik_admin=${session(process.env.VERESNIK_SESSION_SECRET)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200${secure}`});
 }catch(e){console.error('auth',e.message);return fail('Сервис входа временно недоступен.',503);}};
export const config={path:'/api/auth'};
