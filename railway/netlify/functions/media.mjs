import {getStore} from '../../store.mjs';
export default async(req,context)=>{try{const key=context.params.key;if(!/^[a-f0-9]{64}\.(webp|png|jpg|mp4|webm)$/.test(key||''))return new Response(null,{status:404});
 const store=getStore({name:'veresnik-media-v1',consistency:'strong'}),meta=await store.get(key,{type:'json'});if(!meta)return new Response(null,{status:404});
 if(!['GET','HEAD'].includes(req.method))return new Response(null,{status:405});
 const headers={'Content-Type':meta.type,'Cache-Control':'public, max-age=31536000, immutable','Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'};
 let start=0,end=meta.size-1,status=200;const range=req.headers.get('range');
 if(range){const m=/^bytes=(\d*)-(\d*)$/.exec(range);if(!m||(!m[1]&&!m[2]))return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});if(!m[1])start=Math.max(0,meta.size-Number(m[2]));else{start=Number(m[1]);if(m[2])end=Number(m[2]);}end=Math.min(end,meta.size-1,start+2*1024*1024-1);status=206;}
 else if(meta.size>4*1024*1024){end=2*1024*1024-1;status=206;}
 if(start>=meta.size||end<start)return new Response(null,{status:416,headers:{'Content-Range':`bytes */${meta.size}`}});
 if(status===206)headers['Content-Range']=`bytes ${start}-${end}/${meta.size}`;headers['Content-Length']=String(end-start+1);
 if(req.method==='HEAD')return new Response(null,{status,headers});
 const parts=[];for(let i=Math.floor(start/meta.chunkSize);i<=Math.floor(end/meta.chunkSize);i++){const a=await store.get(`parts/${key}/${i}`,{type:'arrayBuffer'});if(!a)throw Error('Missing part');const b=Buffer.from(a);parts.push(b.subarray(Math.max(0,start-i*meta.chunkSize),Math.min(b.length,end-i*meta.chunkSize+1)));}
 return new Response(Buffer.concat(parts),{status,headers});
 }catch(e){console.error('media',e.message);return new Response(null,{status:503});}};
export const config={path:'/media/:key'};
