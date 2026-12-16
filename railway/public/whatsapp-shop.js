'use strict';
(async()=>{
 const link=document.getElementById('sendWhatsApp'),bag=document.getElementById('bagTelegram');
 if(!link||!bag)return;
 let ready=false;try{ready=(await (await fetch('/api/whatsapp/draft',{cache:'no-store'})).json()).ready===true}catch{}
 if(!ready)return;
 const btn=document.createElement('button');btn.type='button';btn.className='secondary';btn.textContent='Продолжить в WhatsApp ↗';bag.after(btn);
 link.textContent='Оформить через WhatsApp ↗';
 let busy=false;
 async function transfer(e){
  e.preventDefault();if(busy)return;
  const status=document.getElementById(e.currentTarget===btn?'bagTelegramStatus':'sendStatus');
  const items=selectedEntries().map(([id,qty])=>({id,qty})),note=[selection.name.trim()?'Имя: '+selection.name.trim():'',selection.idea.trim()?'Идея: '+selection.idea.trim():'',selection.comment.trim()?'Пожелания: '+selection.comment.trim():''].filter(Boolean).join('\n');
  if(!items.length&&!note){status.textContent='Добавьте изделие или опишите идею.';return}
  if(note.length>1000){status.textContent='Сократите пожелания до 1000 символов.';return}
  busy=true;btn.disabled=true;status.textContent='Переносим подборку…';
  try{const r=await fetch('/api/whatsapp/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,note})});if(!r.ok)throw Error();const {url}=await r.json();if(!/^https:\/\/wa\.me\/\d{7,15}\?text=veresnik%3A[a-f0-9]{32}$/.test(url))throw Error();status.textContent='Отправьте подготовленное сообщение в WhatsApp и подтвердите заявку.';location.href=url}
  catch{status.textContent='Не удалось перенести подборку. Попробуйте ещё раз.'}
  finally{busy=false;btn.disabled=false}
 }
 btn.addEventListener('click',transfer);link.addEventListener('click',transfer);
})()
