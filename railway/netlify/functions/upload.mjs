import {editorAccess} from '../../server/editor-access-live.mjs';
import {getStore} from '../../store.mjs';
import {createHash} from 'node:crypto';
import {guard,json,fail,body} from '../../server/core.mjs';
const CHUNK=2*1024*1024,MAX=60*1024*1024;
const types={webp:'image/webp',png:'image/png',jpg:'image/jpeg',mp4:'video/mp4',webm:'video/webm'};
function signature(b,ext){return ext==='jpg'?b[0]===255&&b[1]===216:ext==='png'?b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])):ext==='webp'?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':ext==='mp4'?b.toString('ascii',4,8)==='ftyp':b.subarray(0,4).equals(Buffer.from([26,69,223,163]));}
export default async(req)=>{try{const denied=await editorAccess.protect(req);if(denied)return denied;const u=new URL(req.url),id=u.searchParams.get('id'),ext=u.searchParams.get('ext');if(!/^[a-f0-9]{64}$/.test(id||'')||!types[ext])return fail('Некорректный файл.');
 const store=getStore({name:'veresnik-media-v1',consistency:'strong'}),key=id+'.'+ext;
 if(req.method==='PUT'){const index=Number(u.searchParams.get('part'));if(!Number.isInteger(index)||index<0||index>=30)return fail('Некорректная часть файла.');const buffer=await req.arrayBuffer();if(buffer.byteLength<1||buffer.byteLength>CHUNK)return fail('Слишком большая часть файла.',413);await store.set(`parts/${key}/${index}`,buffer,{onlyIfNew:true});return json({ok:true});}
 if(req.method!=='POST')return fail('Метод не поддерживается.',405);
 const {size}=await body(req,1024);if(!Number.isInteger(size)||size<1||size>MAX||(!ext.startsWith('mp')&&ext!=='webm'&&size>4*1024*1024))return fail('Фото — до 4 МБ, видео — до 60 МБ.');
 if(await store.get(key,{type:'json'}))return json({url:'/media/'+key});
 const count=Math.ceil(size/CHUNK),hash=createHash('sha256');for(let i=0;i<count;i++){const raw=await store.get(`parts/${key}/${i}`,{type:'arrayBuffer'});if(!raw||raw.byteLength!==Math.min(CHUNK,size-i*CHUNK))return fail('Загрузка не завершена. Повторите сохранение.');const b=Buffer.from(raw);if(i===0&&!signature(b,ext))return fail('Содержимое файла не соответствует формату.');hash.update(b);}
 if(hash.digest('hex')!==id)return fail('Файл загрузился с ошибкой. Повторите.');
 await store.setJSON(key,{size,count,type:types[ext],chunkSize:CHUNK},{onlyIfNew:true});return json({url:'/media/'+key});
 }catch(e){console.error('upload',e.message);return fail('Не удалось загрузить файл. Повторите сохранение.',503);}};
export const config={path:'/api/upload'};
