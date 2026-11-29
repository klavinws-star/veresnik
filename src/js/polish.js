'use strict';
(() => {
  // These filters refine the saved product order; they never reorder it.
  const flags = { ready: false, new: false, sale: false };
  $('.catalog-tools').insertAdjacentHTML(
    'afterend',
    `<div class="catalog-refine" aria-label="Уточнить выбор"><div class="catalog-chips"><button type="button" data-refine="ready" aria-pressed="false">В наличии</button><button type="button" data-refine="new" aria-pressed="false">Новинки</button><button type="button" data-refine="sale" aria-pressed="false">Со скидкой</button></div><button type="button" id="clearCatalog" hidden>Сбросить выбор</button></div>`
  );
  const baseMatches = matches;
  matches = function (p) {
    return (
      baseMatches(p) &&
      (!flags.ready || p.availability === 'ready') &&
      (!flags.new || p.isNew) &&
      (!flags.sale || (typeof p.price === 'number' && p.oldPrice > p.price))
    );
  };
  const baseRender = renderCatalog;
  renderCatalog = function () {
    baseRender();
    $('#clearCatalog').hidden = !(query || filter !== 'all' || Object.values(flags).some(Boolean));
    $$('[data-refine]').forEach((b) =>
      b.setAttribute('aria-pressed', String(flags[b.dataset.refine]))
    );
  };
  function resetExtras() {
    for (const k in flags) flags[k] = false;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-refine]');
    if (b) {
      flags[b.dataset.refine] = !flags[b.dataset.refine];
      limit = 12;
      renderCatalog();
    }
  });
  $('#clearCatalog').onclick = () => {
    resetExtras();
    $('#resetFilters').click();
  };
  $('#resetFilters').addEventListener('click', () => {
    resetExtras();
    renderCatalog();
  });
  document.addEventListener(
    'click',
    (e) => {
      if (e.target.closest('[data-category]')) resetExtras();
    },
    true
  );
  const liveCount = $('#resultCount');
  liveCount.setAttribute('role', 'status');
  liveCount.setAttribute('aria-live', 'polite');
  $('#search').setAttribute('enterkeyhint', 'search');
  $('#search').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.target.blur();
      $('#productGrid').scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });

  // A person inspecting a chosen work can return to the same selection.
  $('.product-info').insertAdjacentHTML(
    'afterbegin',
    '<button type="button" id="productBackToBag" class="product-return" hidden>← К вашей подборке</button>'
  );
  $('#productBackToBag').onclick = openBag;
  $('#productDetails').insertAdjacentHTML(
    'afterend',
    '<p id="productAvailability" class="product-availability"></p>'
  );
  $('#addProduct').insertAdjacentHTML(
    'afterend',
    '<button type="button" class="share-work" id="shareProduct"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-5 5 5-5 5 5M5 14v6h14v-6"/></svg>Поделиться работой</button>'
  );
  let returnToBag = false;
  const baseOpen = openProduct;
  openProduct = function (id, start = 0) {
    const fromBag = $('#bagDialog').open || ($('#productDialog').open && returnToBag);
    baseOpen(id, start);
    if (id === 'any-idea' || !byId.has(id)) return;
    returnToBag = fromBag;
    $('#productBackToBag').hidden = !fromBag;
    const p = byId.get(id);
    $('#productAvailability').textContent = p.hidden
      ? 'Сейчас скрыто из каталога — уточните у мастера'
      : p.availability === 'ready'
        ? 'Есть в наличии'
        : p.availability === 'order'
          ? 'Изготовлю на заказ'
          : 'Наличие и срок уточним лично';
    $('#productAvailability').dataset.ready = String(p.availability === 'ready');
  };
  $('#shareProduct').onclick = async () => {
    if (!currentProduct) return;
    const url = new URL(location.href);
    url.search = '';
    url.hash = 'work/' + encodeURIComponent(currentProduct.id);
    if (navigator.share && matchMedia('(pointer:coarse)').matches) {
      try {
        await navigator.share({ title: currentProduct.title, url: url.href });
        return;
      } catch (e) {
        if (e.name === 'AbortError') return;
      }
    }
    toast(
      (await copy(url.href))
        ? 'Ссылка на работу скопирована'
        : 'Не удалось скопировать ссылку. Попробуйте ещё раз.'
    );
  };
  async function followProductLink() {
    if (!location.hash.startsWith('#work/')) return;
    await CatalogCloud.ready;
    let id;
    try {
      id = decodeURIComponent(location.hash.slice(6));
    } catch {
      return;
    }
    const p = byId.get(id);
    if (p && !p.hidden) openProduct(id);
    else toast('Эта работа сейчас недоступна. Посмотрите другие в каталоге.');
  }
  window.addEventListener('hashchange', followProductLink);
  followProductLink();
  $('#productDialog').addEventListener('keydown', (e) => {
    if (e.target.closest('input,textarea,select,video') || e.altKey || e.ctrlKey || e.metaKey)
      return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      $(e.key === 'ArrowLeft' ? '#prevPhoto' : '#nextPhoto').click();
    }
  });
  // Reopen a hidden work only through the owner's editor, never via a public share link.
  $('#productDialog').addEventListener('close', () => {
    if (!$('#productDialog').open) returnToBag = false;
  });

  const loginInput = $('.editor-login input[type=password]');
  loginInput.insertAdjacentHTML(
    'afterend',
    '<button type="button" class="password-toggle" aria-pressed="false">Показать пароль</button>'
  );
  const toggle = $('.password-toggle');
  toggle.onclick = () => {
    const show = loginInput.type === 'password';
    loginInput.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Скрыть пароль' : 'Показать пароль';
    toggle.setAttribute('aria-pressed', String(show));
  };
  $('.editor-login').addEventListener('close', () => {
    loginInput.type = 'password';
    toggle.textContent = 'Показать пароль';
    toggle.setAttribute('aria-pressed', 'false');
  });
  $('#workshopEditor').addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      if (!$('#editorSave').disabled) $('#editorForm').requestSubmit();
    }
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#mobileNav,.menu-button')) closeMenu();
  });
  // Keep the dock's icons consistent across iOS, Android, and desktop fonts.
  const dockIcons = [
    '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
    '<path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/>',
    '<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/>',
  ];
  $$('.mobile-dock>*>span').forEach((s, i) => {
    const badge = s.querySelector('.bag-count');
    s.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + dockIcons[i] + '</svg>';
    if (badge) s.append(badge);
  });
  $('.search>span').innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true">' + dockIcons[0] + '</svg>';
  renderCatalog();
})();
