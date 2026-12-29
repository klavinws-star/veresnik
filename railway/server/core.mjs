import {createHmac,randomBytes,scryptSync,timingSafeEqual,randomUUID} from 'node:crypto';
import CatalogSizes from '../catalog-sizes.js';
export const mediaPattern=/^\/media\/[a-f0-9]{64}\.(?:webp|png|jpg|mp4|webm)$/;
export const assetPattern=/^[\w.-]+\.(?:webp|png|jpe?g|svg|mp4|webm)$/i;
export function checkCatalog(value){
 if(!Array.isArray(value)||!value.length||value.length>300)throw Error('Каталог должен содержать от 1 до 300 товаров.');
 const ids=new Set();const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const media=(v,video=false)=>typeof v==='string'&&(mediaPattern.test(v)||assetPattern.test(v))&&(video?/\.(mp4|webm)$/.test(v):/\.(webp|png|jpe?g|svg)$/i.test(v));
 return value.map(p=>{
  if(!p||!/^[a-zA-Z0-9_-]{1,100}$/.test(p.id)||ids.has(p.id))throw Error('Некорректный или повторный код товара.');ids.add(p.id);
  if(!text(p.title,150).trim()||!Array.isArray(p.photos)||!p.photos.length||p.photos.length>20||p.photos.some(x=>!media(x)))throw Error('Проверьте название и фотографии.');
  const nums=p.price===null?[]:Array.isArray(p.price)?p.price:[p.price];if(nums.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1e8)||Array.isArray(p.price)&&(nums.length!==2||nums[1]<nums[0]))throw Error('Некорректная цена.');
  if(!Array.isArray(p.videos||[])||(p.videos||[]).length>8)throw Error('Не больше 8 видео у товара.');
  const videos=(p.videos||[]).map(v=>{if(!media(v.src,true)||!media(v.poster))throw Error('Некорректное видео.');return {src:v.src,poster:v.poster,title:text(v.title,150),duration:Math.max(0,Math.min(7200,Number(v.duration)||0)),home:!!v.home};});
  return {...(p.sizeRows === undefined ? {} : {sizeRows:CatalogSizes.validate(p.sizeRows)}),id:p.id,title:text(p.title,150).trim(),kind:text(p.kind,60),tag:text(p.tag,100),description:text(p.description,2500),details:text(p.details,1500),price:p.price,priceFrom:!!p.priceFrom,estimate:!!p.estimate,hidden:!!p.hidden,isNew:!!p.isNew,featured:!!p.featured,oldPrice:typeof p.price==='number'&&!p.priceFrom&&Number.isFinite(p.oldPrice)&&p.oldPrice>p.price?p.oldPrice:null,availability:['ready','order'].includes(p.availability)?p.availability:'ask',purposes:['home','bath','gift','all'].includes(p.purposes)?p.purposes:'home',photos:p.photos,photo:p.photos[0],photoCaptions:(Array.isArray(p.photoCaptions)?p.photoCaptions:[]).slice(0,20).map(x=>text(x,250)),related:(Array.isArray(p.related)?p.related:[]).filter(x=>typeof x==='string'&&/^[\w-]{1,100}$/.test(x)),videos};
 });
}
export function hashPassword(password){const salt=randomBytes(16).toString('hex');return `scrypt$${salt}$${scryptSync(password,salt,64).toString('hex')}`;}
export function verifyPassword(password,hash){try{const [kind,salt,value]=hash.split('$');if(kind!=='scrypt'||!/^[a-f0-9]{128}$/.test(value)||password.length>256)return false;return timingSafeEqual(scryptSync(password,salt,64),Buffer.from(value,'hex'));}catch{return false;}}
export function session(secret,now=Date.now()){const payload=Buffer.from(JSON.stringify({expires:now+12*3600000,nonce:randomUUID()})).toString('base64url');return payload+'.'+createHmac('sha256',secret).update(payload).digest('base64url');}
export function validSession(token,secret,now=Date.now()){try{if(!secret||secret.length<32)return false;const [p,s]=token.split('.');const expected=createHmac('sha256',secret).update(p).digest();const actual=Buffer.from(s,'base64url');return actual.length===expected.length&&timingSafeEqual(actual,expected)&&JSON.parse(Buffer.from(p,'base64url')).expires>now;}catch{return false;}}
export function authenticated(req){const token=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('veresnik_admin='))?.slice(15);return validSession(token||'',process.env.VERESNIK_SESSION_SECRET);}
export function sameOrigin(req){return req.headers.get('origin')===new URL(req.url).origin;}
export function json(data,status=200,headers={}){return new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers}});}
export function fail(message,status=400){return json({error:message},status);}
export async function body(req,max=2000000){const bytes=await req.arrayBuffer();if(bytes.byteLength>max)throw Error('Слишком большой запрос.');return JSON.parse(Buffer.from(bytes).toString());}
export function guard(req){if(!sameOrigin(req))return fail('Запрос с другого сайта запрещён.',403);if(!authenticated(req))return fail('Войдите в редактор ещё раз.',401);}
import fields from '../public/site-fields.js';
const limits = new Map(fields.flatMap(group=>group.fields.map(f=>[f.key,f.max])));
export function checkTexts(input) {
 if(!input || typeof input!=='object' || Array.isArray(input)) throw Error('Проверьте тексты сайта.');
 const texts={};
 for (const [key,value] of Object.entries(input)) {
   if(!limits.has(key)||typeof value!=='string'||!value.trim()||value.length>limits.get(key)) throw Error('Проверьте название и длину текстовых полей.');
   texts[key]=value.trim();
 }
 return texts;
}
export async function publish(store,seed,products,revision,texts){
 const current=await store.getWithMetadata('current',{type:'json'});const prev=current?.data||seed;
 if(prev.revision!==revision)return {conflict:true};
 const checked=checkCatalog(products);
 const previousById=new Map(prev.products.map(p=>[p.id,p]));
 for(const item of checked){
   const previous=previousById.get(item.id);
   if(item.sizeRows===undefined && previous?.sizeRows!==undefined)item.sizeRows=previous.sizeRows;
 }
 const catalogById=new Map(checked.map(p=>[p.id,p]));
 for(const item of checked){
   for(const row of item.sizeRows||[]){
     if(!row.ref)continue;
     const part=catalogById.get(row.ref);
     if(!part||part.id===item.id||part.id==='any-idea'||CatalogSizes.rows(part).some(r=>r.ref))throw Error('Проверьте размеры: выберите отдельное изделие, а не вложенный набор.');
   }
 }
 const next={version:1,revision:randomUUID(),updatedAt:new Date().toISOString(),products:checked,texts:texts===undefined?(prev.texts||{}):checkTexts(texts)};
 // Keep the previous snapshot before switching the single atomic pointer.
 await store.setJSON('history/'+prev.revision,prev,{onlyIfNew:true});
 const result=await store.setJSON('current',next,current?{onlyIfMatch:current.etag}:{onlyIfNew:true});
 return result.modified?{catalog:next}:{conflict:true};
}
