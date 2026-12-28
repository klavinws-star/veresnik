import {buildPreviews} from './scripts/build-previews.mjs';
import fs from 'node:fs';
import {masterPage} from './railway/server/master-page.mjs';
const dir='build-veresnik';
const storefront = process.env.VERESNIK_PUBLIC_ORIGIN || 'https://xn--b1agamkqtj.xn--p1ai';
const url = new URL(storefront);
if (url.protocol !== 'https:' || url.origin !== storefront || url.port || !/^[a-z0-9.-]+$/.test(url.hostname)) {
  throw new Error('VERESNIK_PUBLIC_ORIGIN must be an HTTPS origin without a trailing slash');
}
for(const path of ['public','netlify','server'])fs.cpSync('railway/'+path,dir+'/'+path,{recursive:true});
fs.copyFileSync('netlify-store.mjs',dir+'/store.mjs');
fs.copyFileSync('railway/catalog-sizes.js',dir+'/catalog-sizes.js');
fs.writeFileSync(dir + '/server/shop-domain.mjs', 'export const storefront = ' + JSON.stringify(storefront) + ';\n');
await buildPreviews(dir+'/public');
const file=dir+'/public/index.html';
const html=fs.readFileSync(file,'utf8').replaceAll('https://veresnik-production.up.railway.app',storefront);
fs.writeFileSync(file,html);
fs.writeFileSync(dir+'/public/master-catalog.html',masterPage(html));
fs.writeFileSync(dir+'/public/robots.txt','User-agent: *\nDisallow: /api/\nDisallow: /master-catalog.html\n');

