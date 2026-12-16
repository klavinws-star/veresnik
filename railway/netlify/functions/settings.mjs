import {getStore} from '../../store.mjs';
import {json,fail,guard,body} from '../../server/core.mjs';
import {emptySettings,publishSettings} from '../../server/settings.mjs';
export default async req=>{
 try{
  const store=getStore({name:'veresnik-settings-v1',consistency:'strong'});
  if(req.method==='GET')return json(await store.get('contacts',{type:'json'})||emptySettings);
  if(req.method!=='PUT')return fail('Метод не поддерживается.',405);
  const denied=guard(req);if(denied)return denied;
  let input;try{input=await body(req,4096);}catch{return fail('Проверьте данные настроек.');}
  let result;try{result=await publishSettings(store,input);}catch(e){if(e.message.startsWith('Нужна')||e.message.startsWith('Проверьте'))return fail(e.message);throw e;}
  return result?json(result):fail('Ссылки уже изменены на другом устройстве. Загрузите текущие ссылки и повторите правку.',409);
 }catch{return fail('Не удалось сохранить ссылки. Повторите попытку.',503);}
};
export const config={path:'/api/settings'};
