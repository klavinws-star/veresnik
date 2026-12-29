'use strict';
(() => {
 const el=id=>document.getElementById(id),esc=escapeHTML,baseCatalog=structuredClone(products);
 const dbName='veresnik-workshop-editor-v1';
 let dbPromise,editingId='',draftPhotos=[],draftCaptions=[],draftVideos=[],removedPhoto=null,dirty=false,busy=false,lastClick=0,clicks=0;
 let editing=false, screen='products', section='main', group=null, copyDraft={}, filterMode='all', photoIndex=0;
 const dialog=document.createElement('dialog');
 dialog.id='workshopEditor';dialog.className='craft';dialog.setAttribute('aria-labelledby','editorTitle');
 const icons={
  leaf:'M5 19C5 5 15 8 21 3c0 12-4 17-13 15m-4 3L16 9',
  cross:'m6 6 12 12M6 18 18 6',back:'m14 5-7 7 7 7',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  text:'M4 6V4h16v2M12 4v16m-4 0h8',tools:'M4 7h3m4 0h9M4 17h9m4 0h3M7 5h4v4H7zM13 15h4v4h-4z',
  search:'M18 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 5 6',
  plus:'M12 5v14M5 12h14',right:'m10 6 6 6-6 6',
  view:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  copy:'M8 8h12v13H8zM15 5V3H4v13h1',
  save:'m5 12 5 5L20 6',image:'M3 4h18v16H3zM3 17l6-6 4 4 3-3 5 5M17 8h.1',
  down:'m6 10 6 6 6-6',up:'m6 14 6-6 6 6'
 };
 const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
 const tabs=[['products','grid','Товары'],['copy','text','Тексты сайта'],['settings','tools','Настройки']];
 const steps=[['main','Основное'],['photos','Фото и видео'],['sizes','Размеры'],['story','Описание'],['place','Витрина']];
 const stepNames=['Главное','Фото','Размеры','Текст','Витрина'];
 const button=(data,label,ico='')=>'<button type="button" '+data+'>'+(ico?icon(ico):'')+label+'</button>';
 dialog.innerHTML=`
 <header class="c-head">
   <div class="c-brand">${icon('leaf')}<div><small>ВЕРЕСНИК</small><h2 id="editorTitle">Мастерская</h2></div></div>
   <nav aria-label="Управление сайтом">${tabs.map(([k,i,l])=>button('data-page="'+k+'"',l,i)).join('')}</nav>
   ${button('class="c-icon" id="editorClose" aria-label="Закрыть мастерскую"','','cross')}
 </header>
 <p id="editorStatus" role="status" hidden></p>
 <div class="c-body">
 <div class="c-layout" id="productSpace">
   <aside id="inventory">
     <div class="c-tools">
      <div class="c-row"><h3>Мои изделия <small id="inventoryCount"></small></h3>${button('id="editorNew" class="c-primary"','Добавить','plus')}</div>
      <label class="c-search">${icon('search')}<input id="editorSearch" type="search" aria-label="Поиск изделий" placeholder="Название, вид или номер" autocomplete="off"></label>
      <div class="c-row"><select id="itemFilter" aria-label="Фильтр изделий"></select>
      <select id="itemCategory" aria-label="Раздел"><option value="">Все разделы</option><option value="home">Для дома</option><option value="bath">Для бани</option><option value="gift">Подарки</option></select></div>
     </div>
     <div id="editorList"></div>
   </aside>
   <form id="editorForm" novalidate>
     <div class="c-workhead">
       <div class="c-row">
        ${button('class="c-back" id="toList"','К списку','back')}
        <strong id="editorFormTitle"></strong>
        <div class="c-row c-mini">
        ${button('id="duplicateWork" aria-label="Создать копию изделия" title="Создать копию"','Копия','copy')}
        ${button('id="showPreview"','Просмотр','view')}</div>
       </div>
       <nav class="c-steps" aria-label="Поля товара">${steps.map(([k,l],i)=>button('data-step="'+k+'" aria-label="'+l+'"','<span>'+l+'</span><b>'+stepNames[i]+'</b>')).join('')}</nav>
     </div>
     <div id="editScroll" class="c-scroll">
      <div class="c-columns">
       <div class="c-fields">
        <section data-panel="main">
         <div class="c-identity">
          <button type="button" data-go="photos" id="editThumb" aria-label="Изменить фото">${icon('image')}<img id="editorCover" alt=""><span>Фото</span></button>
          <div><label>Название изделия<input id="editTitle" maxlength="150" required placeholder="Например, панно «Солнце»"></label>
          <span id="editorVisibility"></span></div>
         </div>
         <fieldset><legend>Цена</legend>
          <div id="priceModes">${[['fixed','Точная'],['from','От'],['range','Диапазон'],['ask','Уточнить']].map(([k,l])=>button('data-mode="'+k+'"',l)).join('')}</div>
          <div class="c-row" id="priceFields"><label><span id="priceLabel">Цена, ₽</span><input id="editPrice" type="number" inputmode="numeric" min="0" max="100000000" step="1" placeholder="0"></label>
          <label id="upperPrice">До, ₽<input id="editPriceMax" type="number" inputmode="numeric" min="0" max="100000000" step="1" placeholder="0"></label></div>
          <p class="c-hint" id="priceHelp"></p>
          <label class="c-check"><input id="editDiscount" type="checkbox">Скидка на изделие</label>
          <div id="editorDiscountFields">
            <div class="c-row"><label>Старая цена, ₽<input id="editOldPrice" type="number" inputmode="numeric" min="1" step="1" max="100000000"></label>
            <label>Скидка, %<input id="editDiscountPercent" type="number" min="1" max="99" inputmode="numeric" placeholder="15"></label></div>
            ${button('id="applyDiscount"','Рассчитать новую цену')}
          </div>
          <label class="c-check" id="estimateCheck"><input id="editEstimate" type="checkbox">Предварительная оценка</label>
         </fieldset>
         <fieldset><legend>Наличие и раздел</legend>
          <label>Наличие<select id="editAvailability"><option value="ready">Есть в наличии</option><option value="order">Изготовлю на заказ</option><option value="ask">Уточнить у мастера</option></select></label>
          <div class="c-fieldpair"><label>Раздел<select id="editPurpose"><option value="home">Для дома</option><option value="bath">Для бани</option><option value="gift">Фигуры и подарки</option><option value="all">Все разделы</option></select></label>
          <label>Вид изделия<input id="editKind" maxlength="60" required list="kinds" placeholder="Панно, фигура…"></label><datalist id="kinds"></datalist></div>
          <label class="c-check"><input id="editNew" type="checkbox">Показать метку «Новинка»</label>
         </fieldset>
        </section>
        <section data-panel="photos" hidden>
          <div class="c-row"><h3>Фото <small id="photoCountEdit"></small></h3>
            <label class="c-file">${icon('plus')}Добавить фото<input id="editPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div>
          <p class="c-hint">Первый снимок станет обложкой. Можно выбрать сразу несколько или перетащить их сюда.</p>
          <div id="editorPhotos"></div>
          ${button('id="undoEditorPhoto" hidden','Вернуть удалённое фото')}
          <div class="c-row"><h3>Видео</h3><label class="c-file">${icon('plus')}Добавить видео<input id="editVideos" type="file" accept="video/mp4,video/webm" multiple></label></div>
          <p class="c-hint">До 8 роликов в MP4 или WebM, до 60 МБ каждый.</p>
          <div id="editorVideos"></div>
        </section>
        <section data-panel="sizes" hidden></section>
        <section data-panel="story" hidden>
          <h3>Текст карточки</h3>
          <label>Описание<textarea id="editDescription" rows="6" required maxlength="2500" placeholder="Что это за работа и для кого она подойдёт?"></textarea></label>
          <label>Особенности изделия<textarea id="editDetails" rows="4" maxlength="1500" placeholder="Материал, отделка, уход или комплектация"></textarea></label>
          <p class="c-hint">Размеры укажите отдельно во вкладке «Размеры».</p>
        </section>
        <section data-panel="place" hidden>
          <h3>Положение в каталоге</h3>
          <label class="c-check"><input id="hideWork" type="checkbox">Скрыть из каталога</label>
          <p class="c-hint" id="visibilityHint"></p>
          <div id="positionTools">
          <label>Место среди видимых изделий<input id="editPosition" type="number" min="1" inputmode="numeric" step="1"></label>
          <div class="c-row c-move">${button('id="editorFirst"','В начало')}${button('id="editorHigher"','Выше','up')}${button('id="editorLower"','Ниже','down')}</div>
          <div id="nearby"></div>
          </div>
          <h3>Другие действия</h3>
          ${button('id="editorCancel"','Отменить правки')}
          ${button('id="downloadDraft"','Скачать копию с правками')}
          ${button('id="nextMissingSize"','Следующее изделие без размеров')}
        </section>
        ${button('id="nextStep"','Далее →')}
       </div>
       <aside class="c-live"><h4>Как увидит покупатель</h4><div id="liveCard"></div></aside>
      </div>
     </div>
     <footer class="c-foot"><span id="editorSaveFeedback" role="status"></span>${button('id="editorHide"','Скрыть')}<button id="editorSave" class="c-primary" type="submit">${icon('save')}Сохранить</button></footer>
   </form>
 </div>
 <div id="copySpace" class="c-layout" hidden>
    <aside><div class="c-tools"><h3>Тексты сайта</h3><label class="c-search">${icon('search')}<input id="copySearch" aria-label="Поиск по текстам" type="search" placeholder="Найти фразу или блок"></label></div>
    <div id="blockList"></div></aside>
    <form id="copyForm">
      <div class="c-workhead c-row">${button('class="c-back" id="toBlocks"','Блоки','back')}<strong id="copyName"></strong>${button('id="previewBlock"','Просмотр','view')}</div>
      <div class="c-scroll" id="blockScroll"><div id="copyFields"></div></div>
      <footer class="c-foot"><span id="copyFeedback" role="status"></span>${button('id="cancelCopy"','Отменить')}${button('class="c-primary" id="saveCopy"','Сохранить','save')}</footer>
    </form>
 </div>
 <div id="preferences" class="c-scroll" hidden>
  <div class="c-settings">
   <section id="contactSettings"><h3>Контакты мастера</h3><p>Добавьте ссылки на ваши страницы. Пустые поля скрывают соответствующие кнопки с сайта.</p>
   <label>Telegram<input id="editorTelegram" type="url" placeholder="https://t.me/имя"></label>
   <label>MAX (личные сообщения)<input id="editorMax" type="url" placeholder="https://max.ru/u/…"></label>
   <label>Авито (профиль или магазин)<input id="editorAvito" type="url" placeholder="https://www.avito.ru/…"></label>
   <label>MAX (сообщество)<input id="editorMaxCommunity" type="url" placeholder="https://max.ru/…"></label>
   <p>Авито и сообщество MAX появятся на сайте после сохранения ссылок.</p>
   ${button('id="saveContactLinks" class="c-primary"','Сохранить ссылки')}<p role="status" id="contactSaveStatus"></p></section>
   <section class="c-backups"><h3>Резервная копия</h3><p>Сохраните товары и тексты одним файлом. Фотографии и видео останутся на сервере.</p>
   ${button('id="editorExport"','Скачать каталог с текстами')}<label class="c-file">Загрузить из файла<input id="editorImport" type="file" accept=".json,application/json"></label>
   ${button('id="editorLocalBackup"','Старые правки на этом устройстве')}</section>
   <section><h3>Сеанс</h3><p>Изменения появляются на сайте после сохранения. На общем устройстве выйдите из мастерской после работы.</p>
   ${button('id="editorRefresh"','Обновить данные')}${button('id="editorLogout"','Выйти из мастерской')}</section>
  </div>
 </div>
 </div>`;
 document.body.append(dialog);
 const webApp=location.pathname==='/master-catalog.html'?window.Telegram?.WebApp:null;
 if(webApp?.BackButton){
   webApp.BackButton.onClick(()=>{
     if(busy)return;
     if(preview.open){preview.close();return;}
     if(dialog.open&&editing&&matchMedia('(max-width:760px)').matches){if(mayLeave())page(screen);return;}
     if(!dialog.open||mayLeave())location.href='/workshop.html';
   });
   webApp.BackButton.show();
 }
 const sizeEditor=SizeEditor.mount(dialog,byId);
 dialog.querySelector('[data-panel=sizes]').append(dialog.querySelector('.measure-editor'));
 const preview=document.createElement('dialog');
 preview.id='copyPreview';preview.className='craft';preview.setAttribute('aria-label','Предпросмотр');
 preview.innerHTML='<header class="c-row"><strong>Предпросмотр</strong>'+button('id="endPreview"','К правкам','back')+'</header><div class="c-scroll" id="previewSurface"></div>';
 document.body.append(preview);
 el('endPreview').onclick=()=>preview.close();
 preview.onclose=()=>el('previewSurface').replaceChildren();

 function db(){if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>r.result.createObjectStore('settings');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return dbPromise;}
 async function persist(list){const saved=await CatalogCloud.save(list,message=>status(message));list.splice(0,list.length,...saved);}
 async function load(){const database=await db();return new Promise((resolve,reject)=>{const r=database.transaction('settings').objectStore('settings').get('catalog');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});}
 function validate(data){
  if(data?.version!==1||!Array.isArray(data.products)||data.products.length<1||data.products.length>300)throw Error('Нужен файл каталога Вересник.');
  const ids=new Set(),photoOK=s=>typeof s==='string'&&(/^\/media\/[a-f0-9]{64}\.(webp|png|jpg)$/.test(s)||/^[\w.-]+\.(?:webp|png|jpe?g|svg)$/i.test(s)||/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
  const videoOK=v=>v&&typeof v.src==='string'&&(/^\/media\/[a-f0-9]{64}\.(mp4|webm)$/.test(v.src)||/^[\w.-]+\.(?:mp4|webm)$/i.test(v.src)||/^data:video\/(?:mp4|webm);base64,[A-Za-z0-9+/=]+$/.test(v.src))&&photoOK(v.poster);
  const list=data.products.map(p=>{if(!p||!/^[a-zA-Z0-9_-]{1,100}$/.test(p.id)||ids.has(p.id))throw Error('Повторяющийся или некорректный код товара.');ids.add(p.id);
   if(typeof p.title!=='string'||!p.title.trim()||p.title.length>150||!Array.isArray(p.photos)||!p.photos.length||p.photos.length>20||p.photos.some(x=>!photoOK(x)))throw Error('Проверьте название и фотографии товара.');
   const nums=p.price===null?[]:Array.isArray(p.price)?p.price:[p.price];if(nums.some(x=>typeof x!=='number'||!Number.isFinite(x)||x<0||x>1e8)||Array.isArray(p.price)&&(nums.length!==2||nums[1]<nums[0]))throw Error('Некорректная цена.');
   const videos=p.videos===undefined?(baseCatalog.find(b=>b.id===p.id)?.videos||[]):p.videos;if(!Array.isArray(videos)||videos.length>8||videos.some(v=>!videoOK(v)))throw Error('Проверьте видео и их обложки. Не больше 8 роликов у товара.');
   return {...(p.sizeRows === undefined ? {} : {sizeRows:CatalogSizes.validate(p.sizeRows)}),videos:videos.map(v=>({src:v.src,poster:v.poster,title:String(v.title||p.title).slice(0,150),duration:Math.max(0,Math.min(7200,Number(v.duration)||0)),home:!!v.home})),id:p.id,title:p.title.trim(),kind:String(p.kind||'Изделие').slice(0,60),tag:String(p.tag||'').slice(0,100),description:String(p.description||'').slice(0,2500),details:String(p.details||'').slice(0,1500),price:p.price,priceFrom:!!p.priceFrom,estimate:!!p.estimate,hidden:!!p.hidden,isNew:!!p.isNew,oldPrice:typeof p.price==='number'&&!p.priceFrom&&Number.isFinite(p.oldPrice)&&p.oldPrice>p.price?p.oldPrice:null,availability:['ready','order'].includes(p.availability)?p.availability:'ask',purposes:['home','bath','gift','all'].includes(p.purposes)?p.purposes:'home',photos:p.photos,photo:p.photos[0],photoCaptions:Array.isArray(p.photoCaptions)?p.photoCaptions.map(x=>String(x).slice(0,250)):[],related:Array.isArray(p.related)?p.related.filter(x=>typeof x==='string'):[],featured:!!p.featured};
  });
  // Keep IDs used by the permanent hero and featured blocks available.
  for(const p of baseCatalog)if(!ids.has(p.id))list.push({...structuredClone(p),hidden:true});
  return list;
 }
 function apply(list){products.splice(0,products.length,...list);byId.clear();products.forEach(p=>byId.set(p.id,p));for(const id of Object.keys(selection.items))if(!byId.has(id))delete selection.items[id];filter='all';query='';el('search').value='';el('catalogSort').value='master';limit=Math.max(limit,12);renderCatalog();updateCounts();renderWorkshop();}

 const login=document.createElement('dialog');login.className='editor-login';login.innerHTML='<form><p class="eyebrow">МАСТЕРСКАЯ ВЕРЕСНИК</p><h2>Вход в редактор</h2><p>Изменения здесь обновляют сайт для всех посетителей.</p><label>Пароль<input type="password" name="password" autocomplete="current-password" required maxlength="256"></label><p class="login-status" role="status"></p><button class="primary" type="submit">Войти</button><button type="button" class="secondary" data-cancel-login>Отмена</button></form>';document.body.append(login);
 async function signIn(){const state=await CatalogCloud.request('/api/auth');if(!state.configured)throw Error('Редактор пока не подключён.');if(state.authenticated)return;if(location.pathname==='/master-catalog.html')throw Error('Доступ только мастеру. Откройте редактор из Telegram заново.');return new Promise((resolve,reject)=>{const form=login.querySelector('form'),msg=login.querySelector('.login-status'),button=login.querySelector('[type=submit]');msg.textContent='';form.reset();login.showModal();const cancel=()=>{login.close();reject(Error('Вход отменён.'));};login.oncancel=e=>{e.preventDefault();cancel();};login.querySelector('[data-cancel-login]').onclick=cancel;form.onsubmit=async e=>{e.preventDefault();button.disabled=true;msg.textContent='Входим…';try{await CatalogCloud.request('/api/auth',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:form.elements.password.value})});form.reset();login.close();resolve();}catch(e){msg.textContent=e.message;}finally{button.disabled=false;}};});}

 window.openVeresnikEditor=open;
 const access=el('editorAccess');access.addEventListener('click',()=>{const now=Date.now();clicks=now-lastClick<7000?clicks+1:1;lastClick=now;if(clicks===5){clicks=0;open();}});
 const brand=document.querySelector('.header .brand');
 let holdTimer, startX, startY, held=false;
 function cancelHold(){clearTimeout(holdTimer);}
 brand.addEventListener('pointerdown',e=>{
   cancelHold();held=false;
   if(!e.isPrimary||e.button!==0)return;
   startX=e.clientX;startY=e.clientY;
   holdTimer=setTimeout(()=>{held=true;open();},1000);
 });
 brand.addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-startX,e.clientY-startY)>10)cancelHold();});
 for(const event of ['pointerup','pointercancel','pointerleave'])brand.addEventListener(event,cancelHold);
 window.addEventListener('blur',cancelHold);
 brand.addEventListener('dragstart',e=>e.preventDefault());
 brand.addEventListener('contextmenu',e=>e.preventDefault());
 brand.addEventListener('click',e=>{if(held){held=false;e.preventDefault();e.stopImmediatePropagation();}},true);
 brand.addEventListener('keydown',e=>{if(e.shiftKey&&e.key==='Enter'){e.preventDefault();open();}});

 el('editorPhotos').onclick=e=>{if(busy)return;const remove=e.target.closest('[data-photo-remove]'),move=e.target.closest('[data-photo-move]'),cover=e.target.closest('[data-photo-cover]');if(remove){const i=+remove.dataset.photoRemove;removedPhoto={src:draftPhotos[i],caption:draftCaptions[i]||'',index:i};draftPhotos.splice(i,1);draftCaptions.splice(i,1);change();photos();status(draftPhotos.length?'Фото убрано · можно вернуть':'Добавьте новое фото');}if(move){const i=+move.dataset.photoMove,j=i+Number(move.dataset.direction);[draftPhotos[i],draftPhotos[j]]=[draftPhotos[j],draftPhotos[i]];[draftCaptions[i],draftCaptions[j]]=[draftCaptions[j]||'',draftCaptions[i]||''];change();photos();}if(cover){const i=+cover.dataset.photoCover;draftPhotos.unshift(draftPhotos.splice(i,1)[0]);draftCaptions.unshift(draftCaptions.splice(i,1)[0]||'');change();photos();status('Обложка выбрана');}};
 el('undoEditorPhoto').onclick=()=>{if(!removedPhoto||busy)return;draftPhotos.splice(removedPhoto.index,0,removedPhoto.src);draftCaptions.splice(removedPhoto.index,0,removedPhoto.caption);removedPhoto=null;change();photos();status('Фото возвращено.');};

 function videos(){paint();el('editorVideos').innerHTML=draftVideos.map((v,i)=>`<article class="editor-video-row"><img src="${mediaSrc(v.poster)}" alt="Обложка видео"><div><label>Название ролика<input type="text" maxlength="150" data-video-title="${i}" value="${esc(v.title)}"></label><label class="editor-toggle"><input type="checkbox" data-video-home="${i}" ${v.home?'checked':''}> В блок «Из мастерской»</label><button type="button" data-video-remove="${i}">Удалить видео</button><span class="editor-help"> · ${durationLabel(v.duration)}</span></div></article>`).join('');}
 el('editorVideos').addEventListener('input',e=>{if(busy)return;const t=e.target;if(t.hasAttribute('data-video-title'))draftVideos[+t.dataset.videoTitle].title=t.value;if(t.hasAttribute('data-video-home'))draftVideos[+t.dataset.videoHome].home=t.checked;dirty=true;});
 el('editorVideos').onclick=e=>{const b=e.target.closest('[data-video-remove]');if(b&&!busy){draftVideos.splice(+b.dataset.videoRemove,1);change();videos();status('Видео убрано');}};
 function readFileData(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('Не удалось прочитать файл.'));r.readAsDataURL(file);});}
 async function videoFile(file){if(!['video/mp4','video/webm'].includes(file.type)||file.size>60*1024*1024)throw Error('Выберите MP4 или WebM до 60 МБ.');const url=URL.createObjectURL(file),v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';try{const capture=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Видео не открывается в этом браузере. Попробуйте MP4 (H.264).')),15000);v.onerror=()=>{clearTimeout(timer);reject(Error('Формат видео не поддерживается. Попробуйте MP4 (H.264).'));};v.onloadeddata=()=>{v.onloadeddata=null;v.currentTime=Math.min(1,Math.max(0,(v.duration||0)/3));if(v.currentTime===0)captureFrame();};const captureFrame=()=>{try{const c=document.createElement('canvas'),ratio=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight));c.width=Math.round(v.videoWidth*ratio);c.height=Math.round(v.videoHeight*ratio);c.getContext('2d').drawImage(v,0,0,c.width,c.height);clearTimeout(timer);resolve({poster:c.toDataURL('image/webp',.9),duration:Number.isFinite(v.duration)?v.duration:0});}catch{clearTimeout(timer);reject(Error('Не удалось подготовить обложку.'));}};v.onseeked=captureFrame;v.src=url;});return {...capture,src:await readFileData(file),title:file.name.replace(/\.[^.]+$/,''),home:false};}finally{v.pause();v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}}
 el('editVideos').onchange=async e=>{if(busy)return;const files=[...e.target.files];if(files.length+draftVideos.length>8){status('Не больше 8 видео у товара.',true);e.target.value='';return;}lock(true);status('Подготавливаю видео и обложки…');try{for(const file of files){draftVideos.push(await videoFile(file));change();}videos();status('Видео добавлены');}catch(error){videos();status(error.message,true);}finally{e.target.value='';lock(false);}};
 async function imageFile(file){if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)throw Error('Выберите JPG, PNG или WebP до 25 МБ.');const bitmap=await createImageBitmap(file);try{const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height)),canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);return canvas.toDataURL('image/webp',.9);}finally{bitmap.close();}}

 el('editPhotos').onchange=async e=>{if(busy)return;const files=[...e.target.files];if(files.length+draftPhotos.length>20){status('Не больше 20 фотографий у одного товара.',true);e.target.value='';return;}lock(true);status('Подготавливаю фотографии…');try{for(const file of files){draftPhotos.push(await imageFile(file));draftCaptions.push('');}change();photos();status('Фото добавлены');}catch(error){photos();dirty=true;status(error.message,true);}finally{e.target.value='';lock(false);}};

 function download(text,name,type){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}

 el('editorLocalBackup').onclick=async()=>{try{const old=await load();if(!old)return status('Старых локальных правок в этом браузере нет.');download(JSON.stringify(old,null,2),'veresnik-local-backup.json','application/json');status('Старые правки скачаны. Их можно просмотреть и загрузить через «Загрузить каталог».');}catch(e){status('Не удалось прочитать локальную копию.',true);}};

 el('editorLogout').onclick=async()=>{if(busy||!mayLeave())return;if(location.pathname==='/master-catalog.html'){dirty=false;dialog.close();window.Telegram?.WebApp?.close();return}try{await CatalogCloud.request('/api/auth',{method:'DELETE'});dirty=false;dialog.close();toast('Вы вышли из редактора.');}catch(e){status(e.message,true);}};

const activeId=()=>screen==='products'?'editorSaveFeedback':'copyFeedback';
 function status(message,error=false){
   const target=el(activeId()), notice=el('editorStatus');
   const outside=screen==='settings'||(!editing&&error);
   notice.hidden=!outside||!message;
   for(const node of [target,notice]){
    node.textContent=message;
    node.classList.toggle('c-error',error);
   }
   if(error&&message.length>78){notice.hidden=false;target.textContent='Проверьте правки';}
 }
 function lock(value){
   busy=value;dialog.querySelector('.c-body').inert=value;
   dialog.querySelector('.c-head').inert=value;
   dialog.setAttribute('aria-busy',String(value));
 }
 function change(){dirty=true;status('Не сохранено');queueDraft();}
 function mayLeave(){
   if(busy)return false;
   if(dirty&&!confirm('Выйти без сохранения? Правки в этой форме будут отменены.'))return false;
   if(dirty)clearDraft();dirty=false;return true;
 }
 function row(p){return p&&p.id!=='any-idea';}
 const items=()=>products.filter(row);
 function list(){
   const all=items(),q=searchText(el('editorSearch').value),category=el('itemCategory').value;
   const filters={all:['Все',()=>true],live:['На сайте',p=>!p.hidden],hidden:['Скрытые',p=>p.hidden],ready:['В наличии',p=>p.availability==='ready'],new:['Новинки',p=>p.isNew],sale:['Со скидкой',p=>p.oldPrice>0],measure:['Без размеров',p=>!CatalogSizes.complete(p,byId)]};
   el('itemFilter').innerHTML=Object.entries(filters).map(([k,[l,test]])=>'<option value="'+k+'">'+l+' · '+all.filter(test).length+'</option>').join('');
   el('itemFilter').value=filterMode;
   const filtered=all.filter(p=>filters[filterMode][1](p)&&(!category||p.purposes===category||p.purposes==='all'||category==='gift'&&p.kind==='Фигуры')&&(!q||searchText(p.title+' '+p.kind).includes(q)||String(CatalogOrder.position(products,p.id))===q));
   el('inventoryCount').textContent=filtered.length;
   el('editorList').innerHTML=filtered.map(p=>`<button type="button" class="c-item" data-edit="${esc(p.id)}" aria-pressed="${p.id===editingId}">
    <img src="${esc(previewSrc(p.photo))}" loading="lazy" alt=""><span><strong>${esc(p.title)}</strong>
    <small>${p.hidden?'Скрыто':'№ '+CatalogOrder.position(products,p.id)} · ${esc(priceLabel(p))}</small>
    <i data-state="${p.hidden?'off':p.availability}">${p.hidden?'Не на витрине':p.availability==='ready'?'В наличии':p.availability==='order'?'На заказ':'Уточнить'}${p.isNew?' · Новинка':''}${p.oldPrice?' · Скидка':''}</i></span>${icon('right')}</button>`).join('')||'<p class="c-empty">Изделий не нашлось.</p>'+button('id="clearItems"','Сбросить фильтры');
   el('kinds').replaceChildren(...[...new Set(all.map(p=>p.kind))].map(k=>new Option(k,k)));
 }
 function resetList(){filterMode='all';el('itemCategory').value=el('editorSearch').value='';list();}
 el('editorSearch').oninput=list;
 el('itemCategory').onchange=list;
 el('itemFilter').onchange=e=>{filterMode=e.target.value;list();};
 el('editorList').onclick=e=>{
   if(e.target.closest('#clearItems'))return resetList();
   const b=e.target.closest('[data-edit]');if(!b||!mayLeave())return;
   select(b.dataset.edit);showDetail(true);
 };
 function showDetail(value){
   editing=value;dialog.classList.toggle('has-detail',value);
   if(value){el('editorStatus').hidden=true;dialog.querySelector('.c-scroll:not([hidden])')?.scrollTo(0,0);}
 }
 function step(key){
   section=key;
   dialog.querySelectorAll('[data-step]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.step===key)));
   dialog.querySelectorAll('[data-panel]').forEach(p=>p.hidden=p.dataset.panel!==key);
   el('editScroll').scrollTop=0;
   const nav=dialog.querySelector('.c-steps'),btn=nav.querySelector('[aria-pressed=true]');
   nav.scrollLeft=btn.offsetLeft-nav.offsetLeft-(nav.clientWidth-btn.offsetWidth)/2;
   const next=steps[steps.findIndex(s=>s[0]===key)+1];
   el('nextStep').hidden=!next;el('nextStep').textContent=next?'Далее · '+next[1]+' →':'';
 }
 function page(name){
   screen=name;
   el('productSpace').hidden=name!=='products';el('copySpace').hidden=name!=='copy';el('preferences').hidden=name!=='settings';
   dialog.querySelectorAll('[data-page]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.page===name)));
   showDetail(false);el('editorStatus').hidden=true;
   if(name==='products')select(byId.has(editingId)&&editingId!=='any-idea'?editingId:items()[0]?.id);
   if(name==='copy'){el('copySearch').value='';drawCopy(group||SiteCopy.groups[0]);}
   if(name==='settings')el('preferences').scrollTop=0;
 }
 dialog.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b||busy)return;
   if(b.dataset.page&&b.dataset.page!==screen&&mayLeave())page(b.dataset.page);
   if(b.dataset.step||b.dataset.go)step(b.dataset.step||b.dataset.go);
 });
 el('toList').onclick=()=>{if(mayLeave())page('products');};
 el('toBlocks').onclick=()=>{if(mayLeave())page('copy');};
 el('nextStep').onclick=()=>step(steps[steps.findIndex(s=>s[0]===section)+1][0]);
 let priceMode='fixed';
 function mode(value){
   priceMode=value;
   dialog.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===value)));
   const ask=value==='ask',range=value==='range',sale=value==='fixed'&&el('editDiscount').checked;
   el('priceFields').hidden=ask;el('priceLabel').textContent=sale?'Со скидкой, ₽':range?'От, ₽':value==='from'?'Цена от, ₽':'Цена, ₽';
   el('editPrice').disabled=ask;el('editPrice').required=!ask;
   el('upperPrice').hidden=!range;el('editPriceMax').disabled=!range;el('editPriceMax').required=range;
   el('editDiscount').closest('label').hidden=value!=='fixed';
   el('editorDiscountFields').hidden=!sale;el('editOldPrice').disabled=!sale;el('editOldPrice').required=sale;
   el('estimateCheck').hidden=ask;
   el('priceHelp').textContent=ask?'Покупатель увидит «По договорённости».':range?'Укажите нижнюю и верхнюю границы.':value==='from'?'Покупатель увидит минимальную цену.':'';
 }
 el('priceModes').onclick=e=>{const b=e.target.closest('[data-mode]');if(b&&priceMode!==b.dataset.mode){mode(b.dataset.mode);change();paint();}};
 el('editDiscount').onchange=()=>{mode(priceMode);paint();};
 el('applyDiscount').onclick=()=>{
   const old=+el('editOldPrice').value,percent=+el('editDiscountPercent').value;
   if(!(old>0&&percent>=1&&percent<=99))return status('Укажите прежнюю цену и скидку от 1 до 99%.',true);
   el('editPrice').value=Math.round(old*(1-percent/100));change();paint();status('Новая цена '+money(+el('editPrice').value));
 };
 function select(id,source){
   const p=source||byId.get(id);
   editingId=id||'';dirty=false;removedPhoto=null;photoIndex=0;
   draftPhotos=p?[...p.photos]:[];
   draftCaptions=draftPhotos.map((_,i)=>p.photoCaptions?.[i]||'');
   draftVideos=structuredClone(p?.videos||[]);
   sizeEditor.load(p);
   const fields={Title:p?.title||'',Kind:p?.kind||'',Purpose:p?.purposes||'home',Availability:p?.availability||'ask',
     Description:p?.description||'',Details:p?.details||'',Price:Array.isArray(p?.price)?p.price[0]:p?.price??'',
     PriceMax:Array.isArray(p?.price)?p.price[1]:'',OldPrice:p?.oldPrice||'',
     DiscountPercent:p?.oldPrice&&typeof p.price==='number'?Math.round((1-p.price/p.oldPrice)*100):''};
   for(const [key,value] of Object.entries(fields))el('edit'+key).value=value;
   el('editNew').checked=!!p?.isNew;el('editEstimate').checked=!!p?.estimate;
   el('editDiscount').checked=!!p?.oldPrice;el('hideWork').checked=!!p?.hidden;
   mode(Array.isArray(p?.price)?'range':p?.priceFrom?'from':p&&p.price==null?'ask':'fixed');
   el('editPosition').max=CatalogOrder.visible(products).length+(id&&!p?.hidden?0:1);
   el('editPosition').value=id&&!p?.hidden?CatalogOrder.position(products,id):el('editPosition').max;
   el('duplicateWork').hidden=!id;
   el('nextMissingSize').hidden=!items().some(x=>x.id!==editingId&&!CatalogSizes.complete(x,byId));
   photos();videos();list();paint();step('main');status(id?'Сохранено':'Новое изделие');
 }
 function data(){
   const lo=el('editPrice').value,hi=el('editPriceMax').value;
   return {...(byId.get(editingId)||{}),id:editingId||'work-'+Date.now().toString(36),
    title:el('editTitle').value.trim(),kind:el('editKind').value.trim(),purposes:el('editPurpose').value,
    availability:el('editAvailability').value,description:el('editDescription').value.trim(),details:el('editDetails').value.trim(),
    isNew:el('editNew').checked,hidden:el('hideWork').checked,
    price:priceMode==='ask'||lo===''?null:priceMode==='range'?[+lo,+hi]:+lo,
    priceFrom:priceMode==='from',estimate:priceMode!=='ask'&&el('editEstimate').checked,
    oldPrice:priceMode==='fixed'&&el('editDiscount').checked?+el('editOldPrice').value:null,
    photos:draftPhotos,photo:draftPhotos[0],photoCaptions:draftCaptions,videos:draftVideos,sizeRows:sizeEditor.read()};
 }
 function placed(p){
   const updated=products.map(x=>x.id===p.id?p:x);
   if(!byId.has(p.id))updated.push(p);
   return CatalogOrder.move(updated,p.id,el('editPosition').value);
 }
 function cardView(p,full=false){
   const i=Math.min(photoIndex,Math.max(0,draftPhotos.length-1)),src=draftPhotos[i];
   const nums=CatalogSizes.display(p,byId);
   return `<article class="c-card">
   <div class="c-visual">${src?'<img alt="" src="'+esc(full?mediaSrc(src):previewSrc(src))+'">':icon('image')}
    <div class="c-flags">${p.hidden?'<span>Скрыто</span>':''}${productBadges(p)}</div></div>
    ${full&&draftPhotos.length>1?'<div class="c-thumbs">'+draftPhotos.map((s,k)=>'<button data-thumb="'+k+'" aria-label="Фото '+(k+1)+'" aria-pressed="'+(k===i)+'"><img alt="" src="'+esc(previewSrc(s))+'"></button>').join('')+'</div>':''}
    <div class="c-card-body">
    ${full&&draftCaptions[i]?'<small>'+esc(draftCaptions[i])+'</small>':''}
    <small>${esc(p.kind||'Изделие')} · ${esc(el('editAvailability').selectedOptions[0].text)}</small>
    <h3>${esc(p.title||'Новое изделие')}</h3>
    <strong>${priceMarkup(p)}</strong>
    ${full?'<p>'+esc(p.description)+'</p><p>'+esc(p.details)+'</p>':''}
    ${nums.map(r=>'<small>'+esc(r.label)+' · '+esc(r.value||'Уточнить')+'</small>').join('')}
    </div></article>`;
 }
 function paint(){
   const p=data(),pos=el('editPosition'),n=+pos.value;
   el('editorFormTitle').textContent=p.title||'Новое изделие';
   el('editorVisibility').textContent=p.hidden?'Скрыто из каталога':('На витрине · № '+n);
   el('positionTools').hidden=p.hidden;pos.disabled=p.hidden;pos.required=!p.hidden;
   el('editorHide').textContent=p.hidden?'Показать':'Скрыть';
   el('visibilityHint').textContent=p.hidden?'Покупатели не увидят это изделие в каталоге. Вернуть его можно в любой момент.':'Номер влияет на порядок при сортировке «Мой выбор».';
   el('editorFirst').disabled=el('editorHigher').disabled=n<=1;el('editorLower').disabled=n>=+pos.max;
   el('liveCard').innerHTML=cardView(p);
   if(!p.hidden)el('nearby').innerHTML=CatalogOrder.visible(placed(p)).map((item,i)=>Math.abs(i+1-n)<=1?`<div class="${item.id===p.id?'is-here':''}">${i+1} · ${esc(item.title||'Новое изделие')}</div>`:'').join('');
 }
 el('editorForm').addEventListener('input',e=>{
   if(e.target.type==='file')return;
   if(e.target.id==='editPrice'||e.target.id==='editOldPrice'){
     const old=+el('editOldPrice').value,price=+el('editPrice').value;
     el('editDiscountPercent').value=old>price&&price>0?Math.round((1-price/old)*100):'';
   }
   if(e.target.hasAttribute('data-caption'))draftCaptions[+e.target.dataset.caption]=e.target.value;
   change();paint();
 });
 for(const [name,delta] of [['First',0],['Higher',-1],['Lower',1]])el('editor'+name).onclick=()=>{
   const pos=el('editPosition');pos.value=delta?Math.max(1,Math.min(+pos.max,+pos.value+delta)):1;change();paint();
 };
 el('editorHide').onclick=()=>{
   el('hideWork').checked=!el('hideWork').checked;change();paint();
   status(el('hideWork').checked?'Скроется после сохранения':'Появится после сохранения');
 };
 el('editorNew').onclick=()=>{if(mayLeave()){select('');showDetail(true);el('editTitle').focus();}};
 el('duplicateWork').onclick=()=>{
   const clone=data();clone.title=(clone.title+' · копия').slice(0,150);clone.hidden=true;
   select('',clone);showDetail(true);change();status('Копия скрыта до показа');el('editTitle').select();
 };
 el('editorCancel').onclick=()=>{if(mayLeave())select(editingId);};
 el('nextMissingSize').onclick=()=>{
   const pending=items().filter(p=>p.id!==editingId&&!CatalogSizes.complete(p,byId));
   const p=pending.find(x=>!x.hidden)||pending[0];if(p&&mayLeave()){select(p.id);step('sizes');}
 };
 el('showPreview').onclick=()=>{
   photoIndex=0;el('previewSurface').innerHTML=cardView(data(),true);preview.showModal();el('previewSurface').scrollTop=0;
 };
 preview.onclick=e=>{
   const b=e.target.closest('[data-thumb]');if(!b)return;
   photoIndex=+b.dataset.thumb;const offset=preview.querySelector('.c-thumbs').scrollLeft;
   el('previewSurface').innerHTML=cardView(data(),true);preview.querySelector('.c-thumbs').scrollLeft=offset;photoIndex=0;
 };
 function photos(){
   const cover=el('editorCover');cover.hidden=!draftPhotos.length;
   if(!cover.hidden)cover.src=previewSrc(draftPhotos[0]);else cover.removeAttribute('src');
   el('editorPhotos').innerHTML=draftPhotos.map((src,i)=>`<article>
   <div class="c-row"><img loading="lazy" src="${esc(previewSrc(src))}" alt="Фото ${i+1}">
    <div><button type="button" data-photo-cover="${i}" ${i===0?'disabled':''}>${i===0?'✓ Обложка':'На обложку'}</button>
    <div class="c-row"><button type="button" data-photo-move="${i}" data-direction="-1" aria-label="Выше" ${!i?'disabled':''}>${icon('up')}</button>
    <button type="button" data-photo-move="${i}" data-direction="1" aria-label="Ниже" ${i===draftPhotos.length-1?'disabled':''}>${icon('down')}</button>
    <button type="button" data-photo-remove="${i}" aria-label="Удалить фото ${i+1}">${icon('cross')}</button></div></div></div>
    <input aria-label="Подпись фото ${i+1}" placeholder="Подпись к фото ${i+1}" maxlength="250" data-caption="${i}" value="${esc(draftCaptions[i])}"></article>`).join('')||'<button type="button" class="c-drop">'+icon('image')+'Добавьте первый снимок</button>';
   el('undoEditorPhoto').hidden=!removedPhoto||draftPhotos.length>=20;
   el('photoCountEdit').textContent=draftPhotos.length+' / 20';
   paint();
 }
 el('editorPhotos').addEventListener('click',e=>{if(e.target.closest('.c-drop'))el('editPhotos').click();});
 const zone=dialog.querySelector('[data-panel=photos]');
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('c-drag');};
 zone.ondragleave=()=>zone.classList.remove('c-drag');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('c-drag');if(busy)return;el('editPhotos').files=e.dataTransfer.files;el('editPhotos').dispatchEvent(new Event('change'));};
 function problem(key,message,field){
   step(key);status(message,true);if(field){field.focus();field.scrollIntoView({block:'center'});}
 }
 el('editorForm').onsubmit=async e=>{
   e.preventDefault();if(busy||screen!=='products')return;
   const p=data();
   const bad=[...e.target.elements].find(n=>n.willValidate&&!n.validity.valid&&n.id!=='editDiscountPercent');
   if(bad)return problem(bad.closest('[data-panel]')?.dataset.panel||'main','Проверьте поле «'+(bad.closest('label')?.firstChild?.textContent?.trim()||'Значение')+'»',bad);
   if(!p.title||!p.kind)return problem('main','Укажите название и вид изделия',el(p.title?'editKind':'editTitle'));
   if(!p.description)return problem('story','Добавьте описание',el('editDescription'));
   if(!p.photos.length)return problem('photos','Нужна хотя бы одна фотография');
   if(Array.isArray(p.price)&&p.price[1]<p.price[0])return problem('main','Верхняя цена меньше нижней',el('editPriceMax'));
   if(p.oldPrice!==null&&p.oldPrice<=p.price)return problem('main','Прежняя цена должна быть выше текущей',el('editOldPrice'));
   try{CatalogSizes.validate(p.sizeRows);}catch(err){return problem('sizes',err.message);}
   if(!dirty&&editingId)return status('Все изменения сохранены');
   lock(true);
   try{
     const next=validate({version:1,products:placed(p)});
     await persist(next);apply(next);clearDraft();const prev=section;select(p.id);step(prev);
     status(p.hidden?'Сохранено · скрыто':'Сохранено на сайте');
   }catch(error){status(error.message,true);}
   finally{lock(false);}
 };

 function blocks(){
   const q=searchText(el('copySearch').value);
   el('blockList').innerHTML=SiteCopy.groups.filter(g=>searchText(g.name).includes(q)||g.fields.some(f=>searchText(f.label+' '+(CatalogCloud.texts[f.key]||f.defaultValue)).includes(q))).map(g=>
     '<button type="button" class="c-block" data-block="'+g.id+'" aria-pressed="'+(group===g)+'"><span>'+esc(g.name)+'<small>'+g.fields.filter(f=>f.write).length+' полей'+(g.fields.some(f=>CatalogCloud.texts[f.key])?' · изменено':'')+'</small></span>'+icon('right')+'</button>').join('')||'<p class="c-empty">Попробуйте другую фразу</p>';
 }
 function drawCopy(g){
   group=g;copyDraft=CatalogCloud.texts;dirty=false;blocks();el('copyName').textContent=g.name;
   const q=searchText(el('copySearch').value);
   el('copyFields').innerHTML=g.fields.filter(f=>f.write).map(f=>{
     const value=copyDraft[f.key]??f.defaultValue;
     const hit=q&&searchText(f.label+' '+value).includes(q);
     return `<div class="c-copy-field${hit?' match':''}">
       <label>${esc(f.label)}<textarea data-field="${f.key}" rows="${f.max>160?Math.min(10,Math.max(3,Math.ceil(value.length/50))):value.includes('\n')?2:1}" required maxlength="${f.max}">${esc(value)}</textarea></label>
       <div class="c-row"><small>${value.length} / ${f.max}</small><button type="button" data-restore="${f.key}" ${value===f.defaultValue?'disabled':''}>Вернуть исходный текст</button></div>
     </div>`;
   }).join('');
   el('blockScroll').scrollTop=0;status('Изменения видны после сохранения');
   requestAnimationFrame(()=>{el('copyFields').querySelector('.match')?.scrollIntoView({block:'center'});});
 }
 el('copySearch').oninput=blocks;
 el('blockList').onclick=e=>{
   const b=e.target.closest('[data-block]');if(!b||!mayLeave())return;
   drawCopy(SiteCopy.groups.find(g=>g.id===b.dataset.block));showDetail(true);
 };
 el('copyFields').oninput=e=>{
   const input=e.target,f=group.fields.find(f=>f.key===input.dataset.field);
   if(!f)return;
   const field=input.closest('.c-copy-field');
   field.querySelector('small').textContent=input.value.length+' / '+f.max;
   field.querySelector('button').disabled=f.defaultValue===input.value;
   if(f.defaultValue===input.value)delete copyDraft[f.key];else copyDraft[f.key]=input.value;
   change();
 };
 el('copyFields').onclick=e=>{
   const b=e.target.closest('[data-restore]');if(!b)return;
   const input=b.closest('.c-copy-field').querySelector('textarea');
   input.value=group.fields.find(f=>f.key===b.dataset.restore).defaultValue;
   input.dispatchEvent(new Event('input',{bubbles:true}));
 };
 el('cancelCopy').onclick=()=>{if(mayLeave())drawCopy(group);};
 el('copyForm').onsubmit=e=>{e.preventDefault();el('saveCopy').click();};
 el('saveCopy').onclick=async()=>{
   if(busy||!dirty)return;
   const invalid=[...el('copyFields').querySelectorAll('textarea')].find(t=>!t.value.trim()||t.value.length>t.maxLength);
   if(invalid){status('Заполните поле или верните исходный текст',true);invalid.focus();return;}
   lock(true);
   try{
     const result=await CatalogCloud.save(products,status,copyDraft);
     apply(result);clearDraft();dirty=false;copyDraft=CatalogCloud.texts;blocks();status('Тексты сохранены на сайте');
   }catch(error){status(error.message,true);}finally{lock(false);}
 };
 // Render a non-interactive copy using the same CSS. No script or customer form state is passed to the preview.
 el('previewBlock').onclick=()=>{
   const surface=el('previewSurface'), frame=document.createElement('iframe');
   frame.title=group.name;frame.setAttribute('sandbox','allow-same-origin');
   SiteCopy.apply(copyDraft);
   let html='';
   try{
     const selectors={hero:'#top main>.wrap:first-child',benefit:'.benefits,.ribbon',nav:'.header,#mobileNav',selection:'#bagDialog,#sendDialog'};
     const nodes=[...document.querySelectorAll(selectors[group.id]||group.target)];
     for(const node of nodes){
       const clone=node.cloneNode(true);
       clone.querySelectorAll('script,iframe,video,#productGrid,#selectionPreview,#bagItems,#bagUndo').forEach(n=>n.remove());
       clone.querySelectorAll('input,textarea').forEach(n=>{n.removeAttribute('value');n.textContent='';});
       clone.querySelectorAll('.reveal').forEach(n=>n.classList.add('visible','shown'));
       if(clone.tagName==='DIALOG')clone.open=true;
       clone.querySelectorAll('.faq-list details').forEach(d=>d.open=true);
       html+=clone.outerHTML;
     }
   }finally{SiteCopy.apply(CatalogCloud.texts);}
   const sheets=[...document.querySelectorAll('link[rel=stylesheet]')].map(n=>n.outerHTML).join('');
   frame.srcdoc='<!doctype html><html lang="ru"><head><meta charset="utf-8">'+sheets+
    '<style>html,body{overflow:auto!important}body{pointer-events:none}.site{min-height:100vh}.reveal{opacity:1!important;transform:none!important}dialog[open],#mobileNav{display:block!important;position:static!important;max-height:none!important;visibility:visible!important;opacity:1!important;transform:none!important}.hero{max-width:100%}.mobile-dock{display:none!important}</style></head><body><div class="site" id="top"><main>'+html+'</main></div></body></html>';
   surface.replaceChildren(frame);preview.showModal();
 };
 function backup(content,name){
   download(JSON.stringify({version:1,exportedAt:new Date().toISOString(),texts:CatalogCloud.texts,...content},null,2),name,'application/json');
 }
 el('downloadDraft').onclick=()=>backup({products:placed(data())},'veresnik-draft.json');
 el('editorExport').onclick=()=>backup({products},'veresnik-catalog.json');
 el('editorImport').onchange=async e=>{
   const file=e.target.files[0];if(!file||busy)return;
   e.target.value='';lock(true);
   try{
     if(file.size>300*1024*1024)throw Error('Файл слишком большой.');
     const raw=JSON.parse(await file.text()),next=validate(raw);
     if(!confirm('Заменить каталог'+(raw.texts?' и тексты сайта':'')+' данными из файла? Сначала скачается резервная копия.'))return;
     backup({products},'veresnik-backup.json');
     const saved=await CatalogCloud.save(next,status,raw.texts);
     apply(saved);status('Резервная копия загружена на сайт.');
   }catch(error){status(error.message,true);}finally{lock(false);}
 };
 el('editorRefresh').onclick=async()=>{
   if(busy)return;lock(true);
   try{await CatalogCloud.refresh();status('Данные обновлены');}catch(error){status(error.message,true);}finally{lock(false);}
 };
 function close(){if(mayLeave())dialog.close();}
 el('editorClose').onclick=close;
 dialog.oncancel=e=>{e.preventDefault();if(editing&&matchMedia('(max-width:760px)').matches){if(mayLeave())page(screen);}else close();};
 window.saveWorkshopScreen=()=>{if(busy)return;if(screen==='products'&&(editing||dirty))el('editorForm').requestSubmit();if(screen==='copy')el('saveCopy').click();};
 window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue='';}});
  // Local crash recovery. A draft can only be offered after sign-in and on its own catalog revision.
 const scratchKey='workshop-unsaved-v2';
 let draftTimer;
 async function scratch(op,data) {
   const store=(await db()).transaction('settings',op==='get'?'readonly':'readwrite').objectStore('settings');
   return new Promise((resolve,reject)=>{
     const req=op==='put'?store.put(data,scratchKey):store[op](scratchKey);
     req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
   });
 }
 function clearDraft(){clearTimeout(draftTimer);scratch('delete').catch(()=>{});}
 function queueDraft(){
   clearTimeout(draftTimer);
   draftTimer=setTimeout(saveDraft,480);
 }
 async function saveDraft(){
   if(!dirty||!dialog.open||screen==='settings')return;
   const content=screen==='copy'?{block:group.id,texts:copyDraft}:
     {id:editingId,item:data(),section,position:el('editPosition').value,priceMode,
       lo:el('editPrice').value,hi:el('editPriceMax').value,percent:el('editDiscountPercent').value};
   try{
     await scratch('put',{revision:CatalogCloud.revision,at:Date.now(),screen,content});
     if(dirty&&el(activeId()).textContent==='Не сохранено')status('Черновик на устройстве');
   }catch{if(dirty)status('Только в этой вкладке');}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&dirty)saveDraft();});
 async function recoverDraft(){
   const saved=await scratch('get').catch(()=>null);
   if(!saved||dirty||!dialog.open)return;
   if(Date.now()-saved.at>7*86400000){clearDraft();return;}
   const c=saved.content;
   if(saved.revision!==CatalogCloud.revision){
     if(confirm('Сайт уже менялся с момента создания черновика. Скачать старый черновик для сверки?'))download(JSON.stringify(saved,null,2),'veresnik-unsaved.json','application/json');
     clearDraft();return;
   }
   if(!confirm('На этом устройстве остался черновик. Восстановить правки? При отмене черновик удалится.')){clearDraft();return;}
   if(saved.screen==='copy'){
     page('copy');drawCopy(SiteCopy.groups.find(g=>g.id===c.block));showDetail(true);
     for(const input of el('copyFields').querySelectorAll('textarea')){
       const key=input.dataset.field,field=group.fields.find(f=>f.key===key);
       input.value=c.texts[key]??field.defaultValue;input.dispatchEvent(new Event('input',{bubbles:true}));
     }
   }else{
     select(c.id,c.item);showDetail(true);mode(c.priceMode);
     el('editPosition').value=c.position;el('editPrice').value=c.lo;el('editPriceMax').value=c.hi;
     el('editDiscountPercent').value=c.percent;paint();step(c.section);
   }
   dirty=true;status('Черновик восстановлен');
 }

 const ready=CatalogCloud.ready;
 async function open(){
   if(dialog.open||busy||login.open)return;
   try{await ready;await signIn();await CatalogCloud.refresh();closeAll();resetList();dialog.showModal();page('products');
     el('contactSettings').hidden=location.pathname==='/master-catalog.html';
     if(el('contactSettings').hidden)el('editorLogout').textContent='Закрыть мастерскую';
     await recoverDraft();}
   catch(e){toast(e.message);}
 }
 if(location.hash==='#master-panel'&&location.pathname!=='/master-catalog.html')setTimeout(open);
})();
