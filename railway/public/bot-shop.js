'use strict';
(async()=>{
 const buttons=[document.getElementById('sendBot'),document.getElementById('bagTelegram')].filter(Boolean);
 if(!buttons.length)return;
 let ready=false;try{ready=(await (await fetch('/api/telegram/draft',{cache:'no-store'})).json()).ready===true}catch{}
 if(!ready)return;
 let busy=false;
 function update(){const empty=!selectedEntries().length&&!selection.idea.trim();const b=document.getElementById('bagTelegram');if(b)b.disabled=busy||empty}
 for(const b of buttons){b.hidden=false;b.addEventListener('click',async e=>{
  e.preventDefault();if(busy)return;
  const items=selectedEntries().map(([id,qty])=>({id,qty})),note=[selection.name.trim()?'Имя: '+selection.name.trim():'',selection.idea.trim()?'Идея: '+selection.idea.trim():'',selection.comment.trim()?'Пожелания: '+selection.comment.trim():''].filter(Boolean).join('\n');
  const status=document.getElementById(b.id==='bagTelegram'?'bagTelegramStatus':'sendStatus');
  if(!items.length&&!note){status.textContent='Добавьте изделие или опишите свою идею.';return}
  if(note.length>1000){status.textContent='Для переноса в Telegram сократите пожелания до 1000 символов или выберите другой способ связи.';return}
  busy=true;update();for(const x of buttons)x.setAttribute('aria-busy','true');status.textContent='Переносим подборку…';
  try{const r=await fetch('/api/telegram/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,note})});if(!r.ok)throw Error();const {url}=await r.json();if(!/^https:\/\/t\.me\/VeresnikShopBot\?start=order_[a-f0-9]{32}$/.test(url))throw Error();status.textContent='Подборка готова. Проверьте и подтвердите её в Telegram.';location.href=url}
  catch{status.textContent='Не удалось перенести подборку. Попробуйте ещё раз или выберите другой способ связи.'}
  finally{busy=false;for(const x of buttons)x.removeAttribute('aria-busy');update()}
 })}
 const original=document.getElementById('prepareOrder');if(original)new MutationObserver(update).observe(original,{attributes:true,attributeFilter:['disabled']});update();
})()
