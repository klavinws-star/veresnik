import sharp from 'sharp';
import {createWhatsApp} from './whatsapp-core.mjs';
const {WHATSAPP_ACCESS_TOKEN:token,WHATSAPP_APP_SECRET:secret,WHATSAPP_VERIFY_TOKEN:verifyToken,WHATSAPP_PHONE_NUMBER_ID:phoneId,WHATSAPP_NUMBER:number,WHATSAPP_GRAPH_VERSION:version='v27.0'}=process.env;
const enabled=!!token&&/^\d{7,15}$/.test(number||'')&&/^\d+$/.test(phoneId||'')&&!!secret&&!!verifyToken&&/^v\d+\.\d+$/.test(version);
const graph='https://graph.facebook.com/'+version+'/';
async function graphCall(path,options={}){
 const res=await fetch(graph+path,{...options,headers:{Authorization:'Bearer '+token,...options.headers},signal:AbortSignal.timeout(10000),redirect:'error'});
 if(!res.ok)throw Error('WhatsApp API failed: '+res.status);return res.json();
}
async function bytes(res,max=5000000){
 if(!res.ok||!res.body)throw Error('Media unavailable');
 const chunks=[];let n=0;for await(const b of res.body){n+=b.length;if(n>max)throw Error('Media too large');chunks.push(b)}return Buffer.concat(chunks)
}
async function jpeg(input){return sharp(input,{limitInputPixels:16000000}).rotate().resize({width:1200,height:1200,fit:'inside',withoutEnlargement:true}).jpeg({quality:72}).toBuffer()}
async function downloadPhoto(id){
 if(!/^\d+$/.test(id||''))throw Error('Invalid media ID');
 const data=await graphCall(id+'?phone_number_id='+phoneId);
 const url=new URL(data.url);if(url.protocol!=='https:'||!(/(^|\.)facebook\.com$/.test(url.hostname)||/(^|\.)fbcdn\.net$/.test(url.hostname)||/(^|\.)fbsbx\.com$/.test(url.hostname)))throw Error('Invalid media URL');
 if(!['image/jpeg','image/png'].includes(data.mime_type)||data.file_size>5000000)throw Error('Invalid media type');
 const input=await bytes(await fetch(url,{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000),redirect:'error'}));
 const output=await jpeg(input);if(output.length>400000)throw Error('Photo too large');return output.toString('base64');
}
export async function sendWhatsAppStatus(store,order){
 if(!enabled||!/^wa:\d{7,15}$/.test(order.userId))return true;
 const to=order.userId.slice(3),last=await store.get('wa-last-inbound/'+to,{type:'json'});
 if(!last||Date.now()-last.at>=24*3600000-60000)return true;
 const labels={new:'Получена',accepted:'Обсуждение',agreed:'Согласована',working:'Изготовление',ready:'Готова',done:'Завершена',cancelled:'Отменена'};
 const body=['🌿 Вересник · заявка №'+order.id,'Статус: '+(labels[order.status]||'Уточняется'),order.agreedPrice!=null?'Согласованная цена: '+order.agreedPrice+' ₽':'',order.dueDate?'Срок: '+order.dueDate:''].filter(Boolean).join('\n');
 await graphCall(phoneId+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'text',text:{body}})});return true;
}
export function setupWhatsApp({store,catalog,bot,site,ready}){
 const wa=createWhatsApp({store,catalog,bot:enabled?bot:null,site,number,phoneId,secret,verifyToken,ready,
  send:(to,payload)=>graphCall(phoneId+'/messages',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',recipient_type:'individual',to,...payload})}),downloadPhoto});
 async function photo(req){
  if(!enabled)return new Response(null,{status:404});
  if(req.method!=='GET')return new Response(null,{status:405});
  const id=new URL(req.url).searchParams.get('id'),p=(await catalog()).find(x=>x.id===id&&!x.hidden&&x.id!=='any-idea');
  if(!p)return new Response(null,{status:404});
  const file=p.photos?.[0];if(!file||!(/^[\w.-]+\.(webp|jpg|jpeg|png)$/i.test(file)||/^\/media\/[a-f0-9]{64}\.(webp|jpg|png)$/.test(file)))return new Response(null,{status:404});
  try{const url=new URL(file.startsWith('/')?file:'/assets/'+file,site);
   const input=await bytes(await fetch(url,{signal:AbortSignal.timeout(10000),redirect:'error'}),10000000);
   return new Response(await jpeg(input),{headers:{'Content-Type':'image/jpeg','Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff'}});
  }catch{return new Response(null,{status:503})}
 }
 return {...wa,photo};
}
