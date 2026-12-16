'use strict';
(async()=>{
 const button=document.getElementById('sendBot'),footer=document.getElementById('footerTelegram');
 if(!button)return;
 let ready=false;try{ready=(await (await fetch('/api/telegram/draft',{cache:'no-store'})).json()).ready===true}catch{}
 if(!ready)return;
 if(footer){footer.href='https://t.me/VeresnikShopBot';footer.title='Вересник · Мастерская — оформить заявку';new MutationObserver(()=>{if(footer.href!=='https://t.me/VeresnikShopBot')footer.href='https://t.me/VeresnikShopBot'}).observe(footer,{attributes:true,attributeFilter:['href']})}
 button.hidden=false;
 button.addEventListener('click',async e=>{
  e.preventDefault();if(button.dataset.busy)return;
  const items=selectedEntries().map(([id,qty])=>({id,qty}));
  if(!items.length){location.href='https://t.me/VeresnikShopBot';return}
  button.dataset.busy='1';button.setAttribute('aria-busy','true');
  const status=document.getElementById('sendStatus');status.textContent='Подготавливаю подборку для Telegram…';
  try{const r=await fetch('/api/telegram/draft',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items})});if(!r.ok)throw Error();const {url}=await r.json();if(!/^https:\/\/t\.me\/VeresnikShopBot\?start=order_[a-f0-9]{32}$/.test(url))throw Error();status.textContent='Подборка подготовлена. Подтвердите заявку в боте.';location.href=url}
  catch{status.textContent='Не удалось перенести подборку. Попробуйте снова или выберите другой способ связи.'}
  finally{delete button.dataset.busy;button.removeAttribute('aria-busy')}
 });
})()
