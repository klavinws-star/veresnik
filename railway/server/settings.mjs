import {randomUUID} from 'node:crypto';
export function checkSettings(input){
 const result={};
 for(const [key,host] of [['telegram','t.me'],['max','max.ru']]){
  const value=input?.[key];
  if(typeof value!=='string'||value.length>500)throw Error('Проверьте ссылки на профили.');
  if(!value.trim()){result[key]='';continue;}
  let u;try{u=new URL(value.trim());}catch{throw Error('Нужна полная ссылка https://'+host+'/…');}
  if(u.protocol!=='https:'||u.hostname!==host||u.port||u.username||u.password||u.pathname.length<2)throw Error('Нужна личная ссылка https://'+host+'/…');
  result[key]=u.href;
 }
 return result;
}
import initial from './initial-settings.json' with {type:'json'};
export const emptySettings=initial;
export async function publishSettings(store,input){
 const settings=checkSettings(input.settings);
 const current=await store.getWithMetadata('contacts',{type:'json'});
 if((current?.data||emptySettings).revision!==input.revision)return null;
 const next={revision:randomUUID(),settings};
 const result=await store.setJSON('contacts',next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
 return result.modified?next:null;
}
