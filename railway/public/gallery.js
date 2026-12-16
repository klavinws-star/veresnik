(() => {
 const root=document.getElementById('catalog');
 const get=s=>root.querySelector(s);
 const bar=get('.catalog-tools'), refine=get('.catalog-refine'), sort=get('.catalog-sort'), clear=get('#clearCatalog'), order=get('#catalogSort'), meta=get('.catalog-meta');
 if(!bar || !refine || !order || !clear) return;
 const media=matchMedia('(max-width: 760px)');
 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='catalog-options';
 refine.id='catalogOptions';
 toggle.setAttribute('aria-controls',refine.id);
 toggle.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="1.5" fill="none" stroke-linecap="round"><path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/></svg><span hidden></span>';
 const badge=toggle.lastElementChild;
 bar.append(toggle);
 function setOpen(open){
  toggle.setAttribute('aria-expanded',String(open));
  refine.classList.toggle('options-open',open);
 }
 function update(){
  const n=refine.querySelectorAll('[data-refine][aria-pressed="true"]').length+Number(order.value!=='master');
  badge.hidden=!n;
  badge.textContent=n;
  toggle.title='Фильтры и сортировка'+(n?' · выбрано '+n:'');
  toggle.setAttribute('aria-label',toggle.title);
  clear.classList.toggle('sorted',order.value!=='master');
 }
 function layout(){
  setOpen(false);
  if(media.matches){refine.prepend(sort);meta.append(clear)}
  else {bar.insertBefore(sort,toggle);refine.append(clear)}
  update();
 }
 toggle.onclick=()=>setOpen(toggle.getAttribute('aria-expanded')!=='true');
 root.addEventListener('keydown',e=>{
  if(e.key==='Escape' && refine.classList.contains('options-open')){setOpen(false);toggle.focus()}
 });
 get('#resetFilters').addEventListener('click',()=>{order.value='master'},true);
 order.addEventListener('change',update);
 new MutationObserver(update).observe(refine,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
 new MutationObserver(update).observe(get('#resultCount'),{childList:true});
 media.addEventListener('change',layout);
 layout();
})();