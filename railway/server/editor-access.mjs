import {verifyInitData} from './mini-checkout.mjs';
import {guard,fail,sameOrigin} from './core.mjs';
export function createEditorAccess({store,token,clock=()=>Date.now()}){
 async function authorized(req){
  const raw=req.headers.get('x-veresnik-telegram');
  if(raw===null)return false;
  try{const user=verifyInitData(raw,token,clock());return (await store.get('owner',{type:'json'}))?.id===user.id}catch{return false}
 }
 async function protect(req){
  if(req.headers.get('x-veresnik-telegram')===null)return guard(req);
  if(!sameOrigin(req))return fail('Недопустимый источник запроса.',403);
  if(!await authorized(req))return fail('Откройте редактор из Telegram под аккаунтом мастера.',403);
 }
 return {authorized,protect};
}
