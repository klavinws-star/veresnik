import {masterPage} from './server/master-page.mjs';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {pipeline} from 'node:stream/promises';
import {base} from './store.mjs';
import {botWebhook,botDraft,miniCheckout,miniProfile,miniWorkshop,startBot,whatsapp} from './server/bot-runtime.mjs';
import auth from './netlify/functions/auth.mjs';
import catalog from './netlify/functions/catalog.mjs';
import settings from './netlify/functions/settings.mjs';
import upload from './netlify/functions/upload.mjs';
import media from './netlify/functions/media.mjs';
const routes=new Map([['/api/whatsapp/webhook',whatsapp.webhook],['/api/whatsapp/draft',whatsapp.draft],['/api/whatsapp/photo',whatsapp.photo],['/api/auth',auth],['/api/catalog',catalog],['/api/settings',settings],['/api/upload',upload],['/api/telegram/webhook',botWebhook],['/api/telegram/draft',botDraft],['/api/telegram/checkout',miniCheckout],['/api/telegram/profile',miniProfile],['/api/telegram/workshop',miniWorkshop]]);
const types={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',txt:'text/plain; charset=utf-8',svg:'image/svg+xml',jpg:'image/jpeg',png:'image/png',webp:'image/webp',ttf:'font/ttf',mp4:'video/mp4',webm:'video/webm'};
const root=path.resolve('public');
const server=http.createServer(async(req,res)=>{
 const stop=(s)=>{res.statusCode=s;res.end()};
 try{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('X-Frame-Options','SAMEORIGIN');
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  const url=new URL(req.url,base);
  if(url.origin!==base)return stop(400);
  let p=decodeURIComponent(url.pathname);
  if(p==='/mini-shop.html'||p==='/workshop.html'||p==='/master-catalog.html'){res.removeHeader('X-Frame-Options');res.setHeader('Content-Security-Policy', 'frame-ancestors https://web.telegram.org https://*.telegram.org; object-src '+String.fromCharCode(39)+'none'+String.fromCharCode(39));}
  if(p==='/healthz')return stop(200);
  const fn=routes.get(p)||(p.startsWith('/media/')?media:null);
  if(fn){
   const chunks=[];let size=0;
   for await(const b of req){size+=b.length;if(size>2100000)return stop(413);chunks.push(b)}
   const request=new Request(url,{method:req.method,headers:req.headers,body:['GET','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)});
   const ip=(req.headers['x-real-ip']||req.headers['x-forwarded-for']?.split(',').at(-1)||req.socket.remoteAddress).trim();
   const response=await fn(request,{ip,params:{key:p.slice(7)}});
   res.writeHead(response.status,Object.fromEntries(response.headers));
   if(response.body)await pipeline(response.body,res);else res.end();
   return;
  }
  if(!['GET','HEAD'].includes(req.method))return stop(405);
  if(p==='/master-catalog.html'){
   const markup=masterPage(fs.readFileSync(path.join(root,'index.html'),'utf8'));
   res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Cache-Control','no-store');return res.end(req.method==='HEAD'?undefined:markup)
  }
  if(p==='/')p='/index.html';
  if(p==='/robots.txt'){res.setHeader('Content-Type','text/plain');return res.end('User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: '+base+'/sitemap.xml\n')}
  if(p==='/sitemap.xml'){res.setHeader('Content-Type','application/xml');return res.end('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>'+base+'/</loc></url></urlset>')}
  if(!/^\/(?:assets\/)?[a-zA-Z0-9][\w.-]*$/.test(p))return stop(404);
  const f=path.join(root,p),st=fs.statSync(f,{throwIfNoEntry:false});
  if(!st?.isFile())return stop(404);
  const etag='"'+st.size+'-'+Math.trunc(st.mtimeMs)+'"';
  res.setHeader('Content-Type',types[path.extname(f).slice(1)]||'application/octet-stream');
  res.setHeader('Cache-Control',p.startsWith('/assets/')?'public, max-age=604800':'no-cache');
  res.setHeader('ETag',etag);
  res.setHeader('Accept-Ranges','bytes');
  if(req.headers['if-none-match']===etag)return stop(304);
  let start=0,end=st.size-1;
  if(req.headers.range){
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(!m||(!m[1]&&!m[2]))return stop(416);
   if(!m[1])start=Math.max(0,st.size-Number(m[2]));
   else{start=Number(m[1]);if(m[2])end=Math.min(end,Number(m[2]))}
   if(start>end){res.setHeader('Content-Range','bytes */'+st.size);return stop(416)}
   res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+st.size);
  }
  res.setHeader('Content-Length',end-start+1);
  if(req.method==='HEAD')return res.end();
  await pipeline(fs.createReadStream(f,{start,end}),res);
 }catch(e){if(!res.headersSent)stop(500);else res.end();if(!['ERR_STREAM_PREMATURE_CLOSE','ECONNRESET'].includes(e.code))console.error('request',e.name,e.code)}
});
server.listen(Number(process.env.PORT||8080),'0.0.0.0',()=>{console.log('Veresnik online');startBot()});
