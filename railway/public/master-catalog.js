(function(){
'use strict';
const tg=window.Telegram?.WebApp,message=document.getElementById('masterCatalogMessage'),retry=document.getElementById('masterCatalogRetry'),back=document.getElementById('masterCatalogBack');
let busy=false;
back.onclick=()=>{location.href='/workshop.html'};
async function start(){
 if(busy)return;busy=true;retry.hidden=true;
 try{tg?.ready();tg?.expand();if(!tg?.initData)throw Error('Откройте «Ассортимент» из меню бота под аккаунтом мастера.');
 message.textContent='Проверяем доступ мастера…';
 const state=await CatalogCloud.request('/api/auth');
 if(!state.authenticated)throw Error('Редактор доступен только действующему мастеру.');
 message.textContent='Загружаем общий каталог…'; const title=document.getElementById('editorTitle'),note=document.querySelector('#workshopEditor .editor-note');if(title)title.textContent='Ассортимент';if(note)note.textContent='Выберите изделие, измените данные и сохраните. Обновление появится в магазине, боте и на сайте.';
 await window.openVeresnikEditor();
 if(!document.getElementById('workshopEditor')?.open)throw Error('Не удалось открыть редактор. Попробуйте ещё раз.');
 message.textContent='Редактор закрыт. Можно открыть его снова.';
 retry.textContent='Открыть редактор';retry.hidden=false;
 }catch(e){message.textContent=e.message||'Не удалось загрузить редактор.';retry.hidden=false}
 finally{busy=false}
}
retry.onclick=start;start();
})();
