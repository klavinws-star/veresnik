'use strict';
const products = window.PRODUCTS,
  byId = new Map(products.map((p) => [p.id, p]));
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const escapeHTML = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
const priceLabel = (p) => (p.priceFrom ? 'от ' : '') + price(p.price);
const money = (n) => new Intl.NumberFormat('ru-RU').format(n) + ' ₽';
function productBadges(p) {
  return `${p.isNew ? '<span class="product-badge badge-new">Новинка</span>' : ''}${typeof p.price === 'number' && p.oldPrice > p.price ? '<span class="product-badge badge-sale">−' + Math.round((1 - p.price / p.oldPrice) * 100) + '%</span>' : ''}`;
}
function priceMarkup(p) {
  return `${p.oldPrice > p.price && typeof p.price === 'number' ? '<del class="old-price">' + money(p.oldPrice) + '</del>' : ''}<span>${priceLabel(p)}</span>`;
}
const price = (p) =>
  p == null
    ? 'По договорённости'
    : Array.isArray(p)
      ? money(p[0]).replace(' ₽', '') + '–' + money(p[1])
      : money(p);
function mediaSrc(src) {
  if (/^\/media\/[a-f0-9]{64}\.(webp|png|jpg|mp4|webm)$/.test(src)) return src;
  if (/^data:video\/(mp4|webm);base64,[A-Za-z0-9+/=]+$/.test(src)) return src;
  if (src === 'v2-04.webp') src = 'dolphins-warm.svg';
  return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src)
    ? src
    : 'assets/' + encodeURIComponent(src);
}
const storageKey = 'veresnik-selection-v1';
let selection = { items: {}, idea: '', comment: '', name: '' },
  storageOK = true;
try {
  const raw = localStorage.getItem(storageKey);
  if (raw) {
    const v = JSON.parse(raw);
    if (v && typeof v === 'object') {
      for (const [id, q] of Object.entries(v.items || {})) {
        if (/^[a-zA-Z0-9_-]{1,100}$/.test(id) && id !== 'any-idea' && Number.isInteger(q) && q > 0)
          selection.items[id] = Math.min(q, 99);
      }
      for (const k of ['idea', 'comment', 'name'])
        if (typeof v[k] === 'string') selection[k] = v[k].slice(0, k === 'name' ? 100 : 2400);
    }
  } else {
    const old = JSON.parse(localStorage.getItem('veresnik-bag') || '[]');
    if (Array.isArray(old))
      for (const id of old) if (byId.has(id) && id !== 'any-idea') selection.items[id] = 1;
  }
} catch {
  storageOK = false;
}
function selectedEntries() {
  return Object.entries(selection.items).filter(([id]) => byId.has(id));
}
let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), 3500);
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(selection));
    storageOK = true;
  } catch {
    storageOK = false;
  }
  $('#saveNote').textContent = storageOK
    ? 'Подборка сохраняется на этом устройстве.'
    : 'Браузер не разрешил сохранение. Скопируйте заявку перед закрытием страницы.';
  updateCounts();
}
function updateCounts() {
  const count = selectedEntries().reduce((a, [, q]) => a + q, 0) + (selection.idea.trim() ? 1 : 0);
  $$('.bag-count').forEach((el) => (el.textContent = count));
  $$('[data-add]').forEach((el) => {
    const active = !!selection.items[el.dataset.add];
    el.setAttribute('aria-pressed', active);
    el.textContent = active ? '✓' : '+';
    el.setAttribute(
      'aria-label',
      (active ? 'В подборке: ' : 'Добавить в подборку: ') + byId.get(el.dataset.add).title
    );
  });
  $('#prepareOrder').disabled = !(Object.keys(selection.items).length || selection.idea.trim());
}
function add(id) {
  if (id === 'any-idea') {
    closeAll();
    location.hash = 'custom';
    $('#ideaText').focus({ preventScroll: true });
    return;
  }
  selection.items[id] = Math.min(99, (selection.items[id] || 0) + 1);
  save();
  toast('Добавлено в подборку');
}
function closeAll() {
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
}
function showDialog(id) {
  closeAll();
  $('#' + id).showModal();
}
$$('[data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
$$('dialog').forEach((d) =>
  d.addEventListener('click', (e) => {
    if (e.target === d) {
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
        d.close();
    }
  })
);
function closeMenu() {
  const menu = $('#mobileNav');
  menu.classList.remove('open');
  menu.inert = true;
  $('.menu-button').setAttribute('aria-expanded', 'false');
  $('.menu-button').setAttribute('aria-label', 'Открыть меню');
}
$('.menu-button').addEventListener('click', () => {
  const open = $('.menu-button').getAttribute('aria-expanded') !== 'true';
  $('#mobileNav').classList.toggle('open', open);
  $('#mobileNav').inert = !open;
  $('.menu-button').setAttribute('aria-expanded', open);
  $('.menu-button').setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
});
$$('#mobileNav a').forEach((a) => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMenu();
});
let filter = 'all',
  query = '',
  limit = 12;
function searchText(s) {
  return String(s || '')
    .toLocaleLowerCase('ru')
    .replaceAll('ё', 'е')
    .replace(/\s+/g, ' ')
    .trim();
}
function matches(p) {
  const purpose = p.purposes || '';
  const category =
    filter === 'all' ||
    purpose === 'all' ||
    (filter === 'figures'
      ? p.kind === 'Фигуры' || purpose.includes('gift')
      : purpose.includes(filter));
  return (
    !p.hidden &&
    category &&
    searchText(query)
      .split(' ')
      .every((word) => searchText(p.title + ' ' + p.description + ' ' + p.kind).includes(word))
  );
}
function card(p) {
  const idea = p.id === 'any-idea';
  return `<article class="product-card ${idea ? 'card-idea' : ''}"><button class="card-photo" data-product="${p.id}" aria-label="${escapeHTML('Рассмотреть ' + p.title)}"><img src="assets/${escapeHTML(idea ? 'idea-atelier.png' : p.photo)}" alt="${escapeHTML(p.title)}" loading="lazy"><span class="tag">${escapeHTML(idea ? 'ВАША ИДЕЯ' : p.kind)}</span><span class="card-arrow" aria-hidden="true">↗</span></button><div class="card-copy"><button class="card-title" data-product="${p.id}">${escapeHTML(p.title)}</button><div class="card-bottom"><div class="card-price">${price(p.price)}<small>${idea ? 'Обсудим с мастером' : 'Ориентировочная цена'}</small></div><button class="card-add" ${idea ? 'data-product="any-idea"' : `data-add="${p.id}" aria-pressed="false"`} aria-label="${escapeHTML(idea ? 'Предложить свою идею' : 'Добавить в подборку: ' + p.title)}">${idea ? '↗' : '+'}</button></div></div></article>`;
}
function renderCatalog() {
  const list = products.filter((p) => p.id !== 'any-idea' && matches(p));
  const mode = $('#catalogSort')?.value || 'master';
  const value = (p) =>
    typeof p.price === 'number' ? p.price : Array.isArray(p.price) ? p.price[0] : null;
  const discount = (p) =>
    typeof p.price === 'number' && p.oldPrice > p.price ? 1 - p.price / p.oldPrice : 0;
  if (mode === 'price-up' || mode === 'price-down')
    list.sort((a, b) => {
      const x = value(a),
        y = value(b);
      if (x == null) return y == null ? 0 : 1;
      if (y == null) return -1;
      return mode === 'price-up' ? x - y : y - x;
    });
  else if (mode === 'new') list.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
  else if (mode === 'discount') list.sort((a, b) => discount(b) - discount(a));
  else if (mode === 'name') list.sort((a, b) => a.title.localeCompare(b.title, 'ru'));
  const idea = products.find((p) => p.id === 'any-idea' && matches(p));
  if (idea) list.push(idea);
  $('#productGrid').innerHTML = list.slice(0, limit).map(card).join('');
  $('#resultCount').textContent =
    `Показано ${Math.min(limit, list.length)} из ${list.length} работ`;
  $('#showMore').hidden = limit >= list.length;
  $('#noResults').hidden = list.length > 0;
  $$('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.filter === filter));
  updateCounts();
}
$$('[data-filter]').forEach((b) =>
  b.addEventListener('click', () => {
    filter = b.dataset.filter;
    limit = 12;
    renderCatalog();
  })
);
$('#catalogSort').addEventListener('change', () => {
  limit = 12;
  renderCatalog();
});
$('#search').addEventListener('input', (e) => {
  query = e.target.value.trim().toLocaleLowerCase('ru');
  limit = 12;
  renderCatalog();
});
$('#resetFilters').addEventListener('click', () => {
  filter = 'all';
  query = '';
  $('#search').value = '';
  limit = 12;
  renderCatalog();
});
$('#showMore').addEventListener('click', () => {
  limit = products.length;
  renderCatalog();
  toast('Все работы показаны');
});
$$('[data-category]').forEach((a) =>
  a.addEventListener('click', () => {
    filter = a.dataset.category;
    query = '';
    $('#search').value = '';
    limit = 12;
    renderCatalog();
  })
);
$$('[data-catalog]').forEach((b) =>
  b.addEventListener('click', () => {
    location.hash = 'catalog';
  })
);
$$('[data-contact]').forEach((b) =>
  b.addEventListener('click', () => {
    location.hash = 'custom';
  })
);
let currentProduct = null,
  photoIndex = 0;
function renderPhoto() {
  const photos = currentProduct.photos || [currentProduct.photo];
  $('#photoCaption').textContent = currentProduct.photoCaptions?.[photoIndex] || '';
  $('#productPhoto').src = mediaSrc(photos[photoIndex]);
  $('#productPhoto').alt = currentProduct.title + ' — фото ' + (photoIndex + 1);
  $('#photoCount').textContent = `${photoIndex + 1} / ${photos.length}`;
  $('#prevPhoto').disabled = photos.length < 2;
  $('#nextPhoto').disabled = photos.length < 2;
  $('#thumbnails').innerHTML = photos
    .map(
      (src, i) =>
        `<button data-photo="${i}" aria-label="Фото ${i + 1}" aria-current="${i === photoIndex}"><img src="${mediaSrc(src)}" alt=""></button>`
    )
    .join('');
}
function openProduct(id, startPhoto = 0) {
  const p = byId.get(id);
  if (!p) return;
  if (id === 'any-idea') {
    add(id);
    return;
  }
  currentProduct = p;
  renderProductSizes(p);
  photoIndex = Math.max(0, Math.min(p.photos.length - 1, Number(startPhoto) || 0));
  $('#productTitle').textContent = p.title;
  $('#productKind').textContent = p.kind + ' · РУЧНАЯ РАБОТА';
  $('#productDescription').textContent = p.description;
  $('#productDetails').textContent = p.details || '';
  $('#productPrice').innerHTML = priceMarkup(p);
  $('#productKind').innerHTML =
    escapeHTML(p.kind + ' · РУЧНАЯ РАБОТА') +
    '<div class="product-badges">' +
    productBadges(p) +
    '</div>';
  $('#productDetails').textContent =
    (p.details || '') +
    (p.availability === 'ready'
      ? ' · Есть в наличии'
      : p.availability === 'order'
        ? ' · Изготовлю на заказ'
        : '');
  $('#productDialog .price-note').textContent = p.estimate
    ? 'Предварительная оценка. Цена мастера ещё не подтверждена. Размер, исполнение и итоговую стоимость обсудим лично.'
    : 'Цена ориентировочная. Размер, наличие, сроки и доставку уточняйте у Ильдара.';
  $('#productRelated').innerHTML = p.related
    ? '<h3>Дополните свой выбор</h3><p>Каждая позиция заказывается отдельно.</p><div>' +
      p.related
        .filter((id) => byId.has(id) && !byId.get(id).hidden)
        .map(
          (id) =>
            '<button data-product="' + id + '">' + escapeHTML(byId.get(id).title) + '</button>'
        )
        .join('') +
      '</div><button class="text-link" data-custom-set>Обсудить комплект</button>'
    : '';
  renderPhoto();
  updateCounts();
  showDialog('productDialog');
}
$('#prevPhoto').addEventListener('click', () => {
  photoIndex =
    (photoIndex - 1 + productMedia(currentProduct).length) % productMedia(currentProduct).length;
  renderPhoto();
});
$('#nextPhoto').addEventListener('click', () => {
  photoIndex = (photoIndex + 1) % productMedia(currentProduct).length;
  renderPhoto();
});
$('#thumbnails').addEventListener('click', (e) => {
  const b = e.target.closest('[data-photo]');
  if (b) {
    photoIndex = Number(b.dataset.photo);
    renderPhoto();
  }
});
$('#addProduct').addEventListener('click', () => add(currentProduct.id));
document.addEventListener('click', (e) => {
  const product = e.target.closest('[data-product]');
  if (product) openProduct(product.dataset.product, product.dataset.galleryIndex);
  const addButton = e.target.closest('[data-add]');
  if (addButton) add(addButton.dataset.add);
  const bag = e.target.closest('[data-bag]');
  if (bag) openBag();
});
function totals() {
  let lo = 0,
    hi = 0,
    unknown = !!selection.idea.trim(),
    from = false;
  for (const [id, q] of selectedEntries()) {
    const product = byId.get(id),
      p = product.price;
    from = from || !!product.priceFrom;
    if (p == null) unknown = true;
    else if (Array.isArray(p)) {
      lo += p[0] * q;
      hi += p[1] * q;
    } else {
      lo += p * q;
      hi += p * q;
    }
  }
  return { lo, hi, unknown, from };
}
function totalText() {
  const { lo, hi, unknown, from } = totals();
  const base = from
    ? 'от ' + money(lo)
    : lo === hi
      ? money(lo)
      : money(lo).replace(' ₽', '') + '–' + money(hi);
  return lo || hi
    ? base + (unknown ? ' + по договорённости' : '')
    : unknown
      ? 'По договорённости'
      : '—';
}
function renderBag() {
  const entries = selectedEntries();
  $('#bagItems').innerHTML = entries
    .map(([id, q]) => {
      const p = byId.get(id);
      return `<article class="bag-row"><img src="${mediaSrc(p.photo)}" alt="${escapeHTML(p.title)}"><div><h3><button class="bag-product-title" data-product="${id}">${escapeHTML(p.title)}</button></h3><div class="item-price">${priceMarkup(p)} / ${p.id === 'candles-small' ? 'набор' : 'шт.'}${p.estimate ? ' · предварительно' : ''}</div><div class="quantity-caption">Количество</div><div class="quantity"><button data-qty="${id}" data-delta="-1" aria-label="${escapeHTML('Уменьшить количество: ' + p.title)}" ${q === 1 ? 'disabled' : ''}>−</button><span aria-label="Количество">${q}</span><button data-qty="${id}" data-delta="1" aria-label="${escapeHTML('Увеличить количество: ' + p.title)}" ${q === 99 ? 'disabled' : ''}>+</button></div></div><button class="remove-item" data-remove="${id}" aria-label="${escapeHTML('Убрать: ' + p.title)}">×</button></article>`;
    })
    .join('');
  $('#bagEmpty').hidden = entries.length > 0 || !!selection.idea.trim();
  $('#bagTotal').textContent = totalText();
  updateCounts();
}
function openBag() {
  closeMenu();
  $('#bagIdea').value = selection.idea;
  $('#bagComment').value = selection.comment;
  renderBag();
  showDialog('bagDialog');
}
$('#bagItems').addEventListener('click', (e) => {
  const qty = e.target.closest('[data-qty]'),
    remove = e.target.closest('[data-remove]');
  if (qty) {
    const id = qty.dataset.qty;
    selection.items[id] = Math.max(
      1,
      Math.min(99, selection.items[id] + Number(qty.dataset.delta))
    );
    save();
    renderBag();
  }
  if (remove) {
    delete selection.items[remove.dataset.remove];
    save();
    renderBag();
    toast('Работа убрана из подборки');
  }
});
$('#bagIdea').addEventListener('input', (e) => {
  selection.idea = e.target.value;
  save();
  renderBag();
});
$('#bagComment').addEventListener('input', (e) => {
  selection.comment = e.target.value;
  save();
});
$$('[data-return-catalog]').forEach((b) =>
  b.addEventListener('click', () => {
    closeAll();
    history.replaceState(null, '', '#catalog');
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        document.getElementById('catalog').scrollIntoView({ behavior: 'smooth', block: 'start' })
      )
    );
  })
);
$('#ideaForm').addEventListener('submit', (e) => {
  e.preventDefault();
  selection.idea =
    $('#ideaText').value.trim() +
    ($('#ideaSize').value.trim() ? '\nРазмер / место: ' + $('#ideaSize').value.trim() : '');
  selection.name = $('#customerName').value.trim();
  save();
  openBag();
  toast('Идея сохранена в подборке');
});
function orderText() {
  const lines = [
    'Здравствуйте, Ильдар!' + (selection.name ? ' Меня зовут ' + selection.name + '.' : ''),
    'Хочу обсудить заказ в мастерской «Вересник».',
    '',
  ];
  for (const [id, q] of selectedEntries()) {
    const p = byId.get(id);
    lines.push(
      `• ${p.title} — ${q} шт. (${priceLabel(p)} за ${p.id === 'candles-small' ? 'набор' : 'шт.'}, ${p.estimate ? 'предварительная оценка' : 'ориентировочно'})`
    );
  }
  if (selection.idea.trim()) lines.push('', 'Моя идея: ' + selection.idea.trim());
  if (selection.comment.trim()) lines.push('', 'Комментарий: ' + selection.comment.trim());
  lines.push(
    '',
    'Ориентировочная сумма: ' + totalText() + '.',
    'Подскажите, пожалуйста, наличие, итоговую стоимость, сроки и доставку.'
  );
  return lines.join('\n');
}
$('#prepareOrder').addEventListener('click', () => {
  if (!Object.keys(selection.items).length && !selection.idea.trim()) return;
  $('#orderText').value = orderText();
  $('#sendStatus').textContent = 'Заявка ещё не отправлена.';
  showDialog('sendDialog');
});
$('#backToBag').addEventListener('click', openBag);
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
$('#copyOrder').addEventListener('click', async () => {
  if (await copy($('#orderText').value)) {
    $('#sendStatus').textContent = 'Заявка скопирована. Вставьте её в переписку с Ильдаром.';
    toast('Заявка скопирована');
  } else {
    $('#orderText').focus();
    $('#orderText').select();
    $('#sendStatus').textContent =
      'Текст выделен. Скопируйте его вручную: Ctrl+C или «Копировать» на телефоне.';
  }
});
$$('[data-copy-phone]').forEach((b) =>
  b.addEventListener('click', async () =>
    toast(
      (await copy('+79511788946'))
        ? 'Номер скопирован'
        : '+7 951 178-89-46 — скопируйте номер вручную'
    )
  )
);
$('#customerName').value = selection.name;
renderCatalog();
save();
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries)
        if (entry.isIntersecting) {
          entry.target.classList.add('shown');
          observer.unobserve(entry.target);
        }
    },
    { threshold: 0.08 }
  );
  $$('.reveal').forEach((el) => {
    el.classList.add('ready');
    observer.observe(el);
  });
}
