'use strict';
(()=>{
 const defaults={telegram:'',max:'',avito:'',maxCommunity:''};let contacts={...defaults},contactRevision=null;
 function validLink(value,host){try{const u=new URL(value);return u.protocol==='https:'&&(Array.isArray(host)?host.includes(u.hostname):u.hostname===host)&&!u.port&&!u.username&&!u.password&&u.pathname.length>1?u.href:'';}catch{return '';}}
 function contactLinks(){const message=$('#orderText').value;$('#sendWhatsApp').href='https://wa.me/79511788946?text='+encodeURIComponent(message);const tg=validLink(contacts.telegram,'t.me'),max=validLink(contacts.max,'max.ru');const footerTelegram=document.getElementById('footerTelegram');if(footerTelegram)footerTelegram.href=tg||'https://t.me/+79511788946';$('#sendTelegram').hidden=!tg;$('#sendMax').hidden=!max;if(tg){const u=new URL(tg);u.searchParams.set('text',message);$('#sendTelegram').href=u.href;}if(max)$('#sendMax').href=max;for(const [key,hosts] of [['avito',['avito.ru','www.avito.ru']],['maxCommunity','max.ru']]){const link=validLink(contacts[key],hosts);document.querySelectorAll('[data-community='+key+']').forEach(a=>{a.hidden=!link;if(link)a.href=link;else a.removeAttribute('href');});}const row=document.querySelector('.hero-future-socials');if(row)row.hidden=!row.querySelector('a:not([hidden])');}
 $('#prepareOrder').addEventListener('click',contactLinks);$('#orderText').addEventListener('input',contactLinks);
 $('#editorTelegram').value=contacts.telegram;$('#editorMax').value=contacts.max;$('#editorAvito').value=contacts.avito;$('#editorMaxCommunity').value=contacts.maxCommunity;
 const contactStatus=$('#contactSaveStatus'),saveLinks=$('#saveContactLinks');
 saveLinks.disabled=true;
 saveLinks.insertAdjacentHTML('afterend','<button type="button" id="reloadContactLinks">Загрузить текущие ссылки</button>');
 async function loadContacts(){try{const c=await CatalogCloud.request('/api/settings');contacts={...defaults,...c.settings};contactRevision=c.revision;window.SITE_CONFIG.telegram=contacts.telegram;window.SITE_CONFIG.max=contacts.max;$('#editorTelegram').value=contacts.telegram;$('#editorMax').value=contacts.max;$('#editorAvito').value=contacts.avito;$('#editorMaxCommunity').value=contacts.maxCommunity;contactLinks();saveLinks.disabled=false;contactStatus.textContent='Эти ссылки видны всем посетителям.';}catch(e){contactStatus.textContent=e.message;}}
 $('#reloadContactLinks').onclick=loadContacts;
 saveLinks.onclick=async()=>{const tg=$('#editorTelegram').value.trim(),max=$('#editorMax').value.trim(),avito=$('#editorAvito').value.trim(),maxCommunity=$('#editorMaxCommunity').value.trim();if(tg&&!validLink(tg,'t.me')||max&&!validLink(max,'max.ru')||avito&&!validLink(avito,['avito.ru','www.avito.ru'])||maxCommunity&&!validLink(maxCommunity,'max.ru')){contactStatus.textContent='Проверьте ссылки Telegram, MAX и Авито: требуется полный адрес HTTPS.';return;}saveLinks.disabled=true;contactStatus.textContent='Сохраняю…';try{const c=await CatalogCloud.request('/api/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision:contactRevision,settings:{telegram:tg,max,avito,maxCommunity}})});contacts={...defaults,...c.settings};contactRevision=c.revision;window.SITE_CONFIG.telegram=tg;window.SITE_CONFIG.max=max;contactLinks();contactStatus.textContent='Ссылки сохранены.';}catch(e){contactStatus.textContent=e.message;}finally{saveLinks.disabled=false;}};
 loadContacts();

 // Name is useful on mobile even when the visitor starts from the catalog.
 $('#bagComment').closest('label').insertAdjacentHTML('beforebegin','<label class="bag-name">Как к вам обращаться<input id="bagName" autocomplete="given-name" maxlength="100" placeholder="Имя — необязательно"></label>');$('#bagName').value=selection.name;$('#bagName').addEventListener('input',e=>{selection.name=e.target.value;$('#customerName').value=e.target.value;save();});
 const previousOpenBag=openBag;openBag=function(){previousOpenBag();$('#bagName').value=selection.name;};

})();

// Always keep the next step and current total visible beside the basket action.
const renderBagBeforeUsability=renderBag;renderBag=function(){renderBagBeforeUsability();const total=document.getElementById('bagFootTotal');if(total)total.textContent=totalText();};
// Optional background audition chosen on the separate design-selection page.
(()=>{const allowed=['29171330','9629640','8609871','17807979','34042461','35382739','18779097','18630828','33053982','18272151'];try{const chosen=localStorage.getItem('veresnik-forest-preview');if(allowed.includes(chosen)){const section=document.getElementById('featured');section.style.setProperty('background',`linear-gradient(180deg,#081e15b5,#0a2116ad 55%,#071c14df),url('assets/forest-options/${chosen}.jpg') center/cover no-repeat`,'important');}}catch{}})();
