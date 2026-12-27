import fs from 'node:fs';
import {masterPage} from './railway/server/master-page.mjs';
const dir='build-veresnik';
for(const path of ['public','netlify','server'])fs.cpSync('railway/'+path,dir+'/'+path,{recursive:true});
fs.copyFileSync('netlify-store.mjs',dir+'/store.mjs');
const file=dir+'/public/index.html';
const html=fs.readFileSync(file,'utf8').replaceAll('https://veresnik-production.up.railway.app','https://veresnik.netlify.app');
fs.writeFileSync(file,html);
fs.writeFileSync(dir+'/public/master-catalog.html',masterPage(html));
fs.writeFileSync(dir+'/public/robots.txt','User-agent: *\nDisallow: /api/\nDisallow: /master-catalog.html\n');

