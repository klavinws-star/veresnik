const fs=require('fs'),{chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const {publish}=await import('../server/core.mjs');
 let cat=require('../server/seed.json'),storage={getWithMetadata:async()=>({data:cat,etag:cat.revision}),setJSON:async(k,n,opts)=>{if(k==='current'){assert.equal(opts.onlyIfMatch,cat.revision);cat=n;}return {modified:true}}};
 const b=await chromium.launch({channel:'chrome'});
 try{
 const p=await b.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
 p.setDefaultTimeout(10000);
 const errs=[];
 p.on('pageerror',e=>{errs.push(e.message);console.log(e.stack?.slice(0,320))});
 p.on('console',m=>{if(['warning','error'].includes(m.type())&&!/Failed to load|Failed to decode|OTS parsing/.test(m.text()))console.log(m.text().slice(0,100))});
 p.on('dialog',d=>d.accept());
 const host='https://fixture.invalid/';
 const file=f=>'railway/public/'+f;
 await p.route('**/*',async r=>{
  const u=new URL(r.request().url()),f=decodeURIComponent(u.pathname.slice(1));
  if(f.startsWith('assets/')||f.startsWith('media/'))return fs.existsSync(file(f))?r.fulfill({path:file(f)}):r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" height="100" width="100"/>'});
  if(f==='api/auth')return r.fulfill({json:{configured:true,authenticated:true}});
  if(f==='api/catalog'){
   if(r.request().method()==='PUT'){
     const d=r.request().postDataJSON();
     try{let out=await publish(storage,cat,d.products,d.revision,d.texts);if(out.conflict)return r.fulfill({status:409,json:{error:'Конфликт'}})}
     catch(e){console.log(e.message);return r.fulfill({status:400,json:{error:e.message}})}
   } return r.fulfill({json:cat});
  }
  if(f==='api/settings')return r.fulfill({json:{revision:'init',settings:{telegram:'',max:''}}});
  if(f.startsWith('api/'))return r.fulfill({json:{ready:false}});
  if(!f)return r.fulfill({contentType:'text/html',body:fs.readFileSync(file('index.html'),'utf8').replace('</body>','<iframe id="nl-badge-frame" style="border:0;position:fixed;bottom:0;right:0;width:197px;height:64px;z-index:3000" srcdoc="<body style=margin:14px;background:transparent><div style=background:#193239;color:white;border-radius:20px;font:600_13px_Arial;text-align:center;padding:9px>Powered by Netlify</div></body>"></iframe></body>')});
  if(fs.existsSync(file(f)))return r.fulfill({path:file(f)});
  return r.fulfill({status:404,body:''});
 });
 const click=s=>p.locator(s).first().click(),fill=(s,v)=>p.locator(s).first().fill(v),pause=()=>p.waitForTimeout(140);
 const size=async(w,h=844)=>{await p.setViewportSize({width:w,height:h});await pause();};

 const start=async()=>{await p.goto(host);await p.waitForTimeout(750);};
 await start();
 assert(await p.evaluate(()=>SiteCopy.fields.every(f=>f.write&&f.defaultValue&&f.defaultValue.length<=f.max)));
 for(const width of [320,375,390,430,810,1440]){
   await size(width);
   await p.evaluate(()=>document.querySelector('.product-card').scrollIntoView({block:'start',behavior:'instant'}));
   await p.waitForTimeout(500);
   const clear=await p.evaluate(()=>{
     const dock=document.querySelector('.mobile-dock'),badge=document.querySelector('#nl-badge-frame').getBoundingClientRect();
     const rect=dock.getBoundingClientRect();
     return getComputedStyle(dock).visibility==='visible' && dock.classList.contains('visible') && (rect.right<=badge.left||rect.bottom<=badge.top);
   });
   assert(clear,'badge covers dock at '+width);
 }
 await size(390);await p.evaluate(()=>window.openVeresnikEditor());await pause();
 await click('[data-edit=mandala]');
 const widths=[320,360,375,390,430,768,1024,1440];
 for(const w of widths) {
   await size(w,w<=375?650:820);
   for(const name of ['main','photos','sizes','story','place']){
     await click('[data-step='+name+']');
     const over=await p.evaluate(()=>[...document.querySelectorAll('#workshopEditor, .c-steps,.c-workhead,#editScroll,.c-foot,.c-columns,.c-fields,fieldset, .measure-editor, .c-move,.c-steps button')].filter(n=>n.clientWidth&&n.scrollWidth>n.clientWidth+2).map(n=>[n.id||n.className||n.innerText.slice(0,20),n.clientWidth,n.scrollWidth]));
     assert.deepEqual(over,[],w+' '+name);
     assert(await p.locator('#editorSave').evaluate(n=>n.getBoundingClientRect().bottom<=innerHeight+1));
   }
 }
 await size(375,780);await click('[data-step=main]');await fill('#editTitle','Проверяем черновик');
 await p.waitForTimeout(850);assert.match(await p.locator('#editorSaveFeedback').textContent(),/Черновик/);
 await p.reload({waitUntil:'domcontentloaded'});await p.evaluate(()=>window.openVeresnikEditor());await p.waitForTimeout(400);
 assert.equal(await p.locator('#editTitle').inputValue(),'Проверяем черновик');
 await click('[data-step=photos]');await click('[data-photo-cover="1"]');await click('[data-photo-remove="0"]');await click('#undoEditorPhoto');
 await click('[data-step=sizes]');await fill('.measure-numbers input','65');await click('#editorSave');await pause();
 assert.equal(cat.products[0].photo,'v2-15.webp');assert.match(cat.products[0].sizeRows[0].value,/65/);
 await click('#toList');await click('#editorNew');await fill('#editTitle','Новинка');await click('#editorSave');await pause();assert.equal(cat.products.length,35);
 await fill('#editKind','Декор');await click('[data-mode=ask]');await click('[data-step=photos]');
 await p.locator('#editPhotos').setInputFiles(file('assets/v2-02.webp'));await p.waitForFunction(()=>document.querySelector('#workshopEditor').getAttribute('aria-busy')==='false'&&document.querySelectorAll('#editorPhotos article').length===1);
 await click('[data-step=story]');await fill('#editDescription','Тестовая новинка');await click('#showPreview');await click('#endPreview');
 await click('#toList');await click('[data-page=copy]');await click('[data-block=compare]');await fill('[data-field="compare.rabbit_before"]','Первое сравнение');await click('#saveCopy');await pause();
 assert.equal(await p.locator('#comparisonBeforeCopy').textContent(),'Первое сравнение');
 await click('#toBlocks');await fill('#copySearch','Первое сравнение');await click('[data-block=compare]');await click('[data-restore="compare.rabbit_before"]');await click('#saveCopy');await pause();assert.equal(cat.texts['compare.rabbit_before'],undefined);
 await click('#toBlocks');await click('[data-page=products]');await click('[data-edit=squirrel]');await fill('#editPrice','990');cat={...cat,revision:'other-device'};await click('#editorSave');await pause();
 assert.equal(await p.locator('#editPrice').inputValue(),'990');assert.match(await p.locator('#editorSaveFeedback').textContent(),/Конфликт/);
 assert.equal(errs.length,0);console.log('PASS menu clearance, widths, draft, cover, sizes, new photo, copy reset, conflict');

 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
