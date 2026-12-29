import {randomUUID} from 'node:crypto';
export function checkSettings(input){
 const result={};
 for(const [key,host] of [['telegram','t.me'],['max','max.ru'],['avito',['avito.ru','www.avito.ru']],['maxCommunity','max.ru']]){
  const value=input?.[key]??((key==="avito"||key==="maxCommunity")?"":undefined); const hosts=Array.isArray(host)?host:[host],label=hosts[0];
  if(typeof value!=='string'||value.length>500)throw Error('Проверьте ссылки на профили.');
  if(!value.trim()){result[key]='';continue;}
  let u;try{u=new URL(value.trim());}catch{throw Error('Нужна полная ссылка https://'+label+'/…');}
  if(u.protocol!=='https:'||!hosts.includes(u.hostname)||u.port||u.username||u.password||u.pathname.length<2)throw Error('Нужна личная ссылка https://'+label+'/…');
  result[key]=u.href;
 }
 return result;
}
import initial from './initial-settings.json' with {type:'json'};
export const emptySettings=initial;
export async function publishSettings(store,input){
 const current=await store.getWithMetadata('contacts',{type:'json'});
 const settings=checkSettings({...((current?.data||emptySettings).settings),...input.settings});
 if((current?.data||emptySettings).revision!==input.revision)return null;
 const next={revision:randomUUID(),settings};
 const result=await store.setJSON('contacts',next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
 return result.modified?next:null;
}
