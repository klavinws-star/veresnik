'use strict';
// Shared workshop editor. All mutations require a server-authenticated session.
(() => {
  const baseCatalog = structuredClone(products),
    dbName = 'veresnik-workshop-editor-v1';
  let dbPromise,
    ready,
    editingId = '',
    draftPhotos = [],
    draftCaptions = [],
    draftVideos = [],
    removedPhoto = null,
    dirty = false,
    busy = false,
    lastClick = 0,
    clicks = 0;
  const el = (id) => document.getElementById(id),
    esc = escapeHTML;
  const dialog = document.createElement('dialog');
  dialog.id = 'workshopEditor';
  dialog.className = 'workshop-editor';
  dialog.setAttribute('aria-labelledby', 'editorTitle');
  dialog.innerHTML = `<header class="editor-head"><div><small>МАСТЕРСКАЯ ИЛЬДАРА</small><h2 id="editorTitle">Редактор товаров</h2></div><button type="button" id="editorClose" aria-label="Закрыть редактор">×</button></header><p class="editor-note">После сохранения изменения доступны всем посетителям. Номер задаёт порядок видимых работ сверху вниз. Если работы начинаются на одной высоте, первой идёт левая.</p><div class="editor-tools"><button id="editorNew" type="button">＋ Новый товар</button><button id="editorExport" type="button">Скачать каталог</button><label class="editor-import">Загрузить каталог<input id="editorImport" type="file" accept=".json,application/json"></label><button id="editorRefresh" type="button">Загрузить актуальную версию</button><button id="editorLocalBackup" type="button">Скачать старые локальные правки</button><button id="editorLogout" type="button">Выйти</button></div><p id="editorStatus" class="editor-status" role="status"></p><div class="editor-layout"><aside><label>Найти товар<input id="editorSearch" type="search" placeholder="Название…"></label><div id="editorList" class="editor-list"></div></aside><form id="editorForm"><div class="editor-form-head"><img id="editorCover" alt="Обложка выбранной работы" hidden><h3 id="editorFormTitle">Выберите работу</h3><span id="editorVisibility"></span></div><div class="editor-position"><label>Место в каталоге<input id="editPosition" type="number" min="1" step="1"></label><div><button id="editorFirst" type="button">↑ В самое начало</button><button id="editorHigher" type="button">Выше</button><button id="editorLower" type="button">Ниже</button></div><p class="editor-help">Позиция среди видимых работ при сортировке «Выбор мастера». Скрытые работы и карточка своей идеи не занимают номер.</p></div><label>Название<input id="editTitle" required maxlength="150" autocomplete="off"></label><div class="editor-two"><label>Раздел<select id="editPurpose"><option value="home">Для дома</option><option value="bath">Для бани</option><option value="gift">Фигуры и подарки</option><option value="all">Все разделы</option></select></label><label>Вид изделия<input id="editKind" required maxlength="60" placeholder="Панно, подставка, фигура…"></label></div><div class="editor-two"><label>Цена, ₽<input id="editPrice" type="number" min="0" max="100000000" step="1" placeholder="Пусто — по договорённости"></label><label>Верхняя цена, ₽<input id="editPriceMax" type="number" min="0" max="100000000" step="1" placeholder="Если нужен диапазон"></label></div><div class="editor-checks"><label><input id="editPriceFrom" type="checkbox"> Цена «от»</label><label><input id="editEstimate" type="checkbox"> Предварительная оценка</label></div><div class="editor-merch"><h3>Как показать работу</h3><label class="editor-toggle"><input id="editNew" type="checkbox"> Отметить как новинку</label><label>Наличие<select id="editAvailability"><option value="ask">Уточнить у мастера</option><option value="ready">Есть в наличии</option><option value="order">Изготовлю на заказ</option></select></label><label class="editor-toggle"><input id="editDiscount" type="checkbox"> Скидка на эту работу</label><div id="editorDiscountFields" hidden><label>Цена до скидки, ₽<input id="editOldPrice" type="number" min="1" step="1" placeholder="Прежняя цена"></label><div class="discount-calculator"><label>Скидка, %<input id="editDiscountPercent" type="number" min="1" max="99" placeholder="Например, 15"></label><button type="button" id="applyDiscount">Рассчитать цену</button></div><p class="editor-help">Текущая цена выше — цена со скидкой. Старая будет зачёркнута. Скидка применяется только к одной точной цене, без диапазона и «от».</p></div></div><label>Описание<textarea id="editDescription" rows="3" maxlength="2500" required></textarea></label><label>Особенности изделия<textarea id="editDetails" rows="2" maxlength="1500" placeholder="Только известные характеристики"></textarea></label><div class="editor-photo-head"><h3>Фотографии</h3><label class="editor-upload">＋ Добавить фото<input id="editPhotos" type="file" accept="image/jpeg,image/png,image/webp" multiple></label></div><p class="editor-help">Нажмите «Сделать главным» для обложки. Удалённое фото можно вернуть до сохранения. Исходники на компьютере не удаляются.</p><div id="editorPhotos" class="editor-photos"></div><button type="button" id="undoEditorPhoto" hidden>Вернуть удалённое фото</button><div class="editor-photo-head"><h3>Видео</h3><label class="editor-upload">＋ Добавить видео<input id="editVideos" type="file" accept="video/mp4,video/webm" multiple></label></div><p class="editor-help">MP4 или WebM до 60 МБ. Обложка выбирается из самого ролика. Можно показать видео в блоке «Из мастерской». Видео сохраняются вместе с каталогом.</p><div id="editorVideos" class="editor-videos"></div><div class="editor-save"><p id="editorSaveFeedback" class="editor-save-feedback" role="status" aria-live="polite">Сохраните изменения, чтобы их увидели все посетители.</p><button type="submit" class="primary" id="editorSave">Сохранить товар</button><button type="button" id="editorHide">Скрыть из каталога</button><button type="button" id="editorCancel">Отменить правки</button></div></form></div>`;
  document.body.append(dialog);
  const sizeEditor = SizeEditor.mount(dialog, byId);
  el('editorForm').addEventListener('input', () =>
    status('Есть изменения — нажмите «Сохранить товар».')
  );
  el('editorForm').addEventListener(
    'invalid',
    () => status('Заполните отмеченное поле перед сохранением.', true),
    true
  );
  function status(s, error = false) {
    el('editorStatus').textContent = s;
    el('editorStatus').classList.toggle('error', error);
    const feedback = el('editorSaveFeedback'),
      saved = !error && s.startsWith('Опубликовано');
    el('nextMissingSize').hidden =
      !saved ||
      !products.some(
        (p) => p.id !== editingId && p.id !== 'any-idea' && !CatalogSizes.complete(p, byId)
      );
    feedback.textContent = s;
    feedback.classList.toggle('error', error);
    feedback.classList.toggle('saved', saved);
    el('editorSave').dataset.saved = String(saved);
    if (!busy)
      el('editorSave').textContent = saved ? '✓ Опубликовано для всех!' : 'Сохранить товар';
  }
  function db() {
    if (!dbPromise)
      dbPromise = new Promise((resolve, reject) => {
        const r = indexedDB.open(dbName, 1);
        r.onupgradeneeded = () => r.result.createObjectStore('settings');
        r.onsuccess = () => resolve(r.result);
        r.onerror = () => reject(r.error);
      });
    return dbPromise;
  }
  async function persist(list) {
    const saved = await CatalogCloud.save(list, (message) => status(message));
    list.splice(0, list.length, ...saved);
  }
  async function load() {
    const database = await db();
    return new Promise((resolve, reject) => {
      const r = database.transaction('settings').objectStore('settings').get('catalog');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  function validate(data) {
    if (
      data?.version !== 1 ||
      !Array.isArray(data.products) ||
      data.products.length < 1 ||
      data.products.length > 300
    )
      throw Error('Нужен файл каталога Вересник.');
    const ids = new Set(),
      photoOK = (s) =>
        typeof s === 'string' &&
        (/^\/media\/[a-f0-9]{64}\.(webp|png|jpg)$/.test(s) ||
          /^[\w.-]+\.(?:webp|png|jpe?g|svg)$/i.test(s) ||
          /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s));
    const videoOK = (v) =>
      v &&
      typeof v.src === 'string' &&
      (/^\/media\/[a-f0-9]{64}\.(mp4|webm)$/.test(v.src) ||
        /^[\w.-]+\.(?:mp4|webm)$/i.test(v.src) ||
        /^data:video\/(?:mp4|webm);base64,[A-Za-z0-9+/=]+$/.test(v.src)) &&
      photoOK(v.poster);
    const list = data.products.map((p) => {
      if (!p || !/^[a-zA-Z0-9_-]{1,100}$/.test(p.id) || ids.has(p.id))
        throw Error('Повторяющийся или некорректный код товара.');
      ids.add(p.id);
      if (
        typeof p.title !== 'string' ||
        !p.title.trim() ||
        p.title.length > 150 ||
        !Array.isArray(p.photos) ||
        !p.photos.length ||
        p.photos.length > 20 ||
        p.photos.some((x) => !photoOK(x))
      )
        throw Error('Проверьте название и фотографии товара.');
      const nums = p.price === null ? [] : Array.isArray(p.price) ? p.price : [p.price];
      if (
        nums.some((x) => typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > 1e8) ||
        (Array.isArray(p.price) && (nums.length !== 2 || nums[1] < nums[0]))
      )
        throw Error('Некорректная цена.');
      const videos =
        p.videos === undefined ? baseCatalog.find((b) => b.id === p.id)?.videos || [] : p.videos;
      if (!Array.isArray(videos) || videos.length > 8 || videos.some((v) => !videoOK(v)))
        throw Error('Проверьте видео и их обложки. Не больше 8 роликов у товара.');
      return {
        ...(p.sizeRows === undefined ? {} : { sizeRows: CatalogSizes.validate(p.sizeRows) }),
        videos: videos.map((v) => ({
          src: v.src,
          poster: v.poster,
          title: String(v.title || p.title).slice(0, 150),
          duration: Math.max(0, Math.min(7200, Number(v.duration) || 0)),
          home: !!v.home,
        })),
        id: p.id,
        title: p.title.trim(),
        kind: String(p.kind || 'Изделие').slice(0, 60),
        tag: String(p.tag || '').slice(0, 100),
        description: String(p.description || '').slice(0, 2500),
        details: String(p.details || '').slice(0, 1500),
        price: p.price,
        priceFrom: !!p.priceFrom,
        estimate: !!p.estimate,
        hidden: !!p.hidden,
        isNew: !!p.isNew,
        oldPrice:
          typeof p.price === 'number' &&
          !p.priceFrom &&
          Number.isFinite(p.oldPrice) &&
          p.oldPrice > p.price
            ? p.oldPrice
            : null,
        availability: ['ready', 'order'].includes(p.availability) ? p.availability : 'ask',
        purposes: ['home', 'bath', 'gift', 'all'].includes(p.purposes) ? p.purposes : 'home',
        photos: p.photos,
        photo: p.photos[0],
        photoCaptions: Array.isArray(p.photoCaptions)
          ? p.photoCaptions.map((x) => String(x).slice(0, 250))
          : [],
        related: Array.isArray(p.related) ? p.related.filter((x) => typeof x === 'string') : [],
        featured: !!p.featured,
      };
    });
    // Keep IDs used by the permanent hero and featured blocks available.
    for (const p of baseCatalog)
      if (!ids.has(p.id)) list.push({ ...structuredClone(p), hidden: true });
    return list;
  }
  function apply(list) {
    products.splice(0, products.length, ...list);
    byId.clear();
    products.forEach((p) => byId.set(p.id, p));
    for (const id of Object.keys(selection.items)) if (!byId.has(id)) delete selection.items[id];
    filter = 'all';
    query = '';
    el('search').value = '';
    el('catalogSort').value = 'master';
    limit = Math.max(limit, 12);
    renderCatalog();
    updateCounts();
    renderWorkshop();
  }
  el('editorList').insertAdjacentHTML(
    'beforebegin',
    '<label class="measure-filter"><input type="checkbox" id="sizeMissingOnly"> Только без полных размеров</label>'
  );
  el('sizeMissingOnly').onchange = list;
  function list() {
    const q = el('editorSearch').value.toLocaleLowerCase('ru');
    el('editorList').innerHTML =
      products
        .filter(
          (p) =>
            p.id !== 'any-idea' &&
            p.title.toLocaleLowerCase('ru').includes(q) &&
            (!el('sizeMissingOnly').checked || !CatalogSizes.complete(p, byId))
        )
        .map(
          (p) =>
            `<button type="button" data-edit="${esc(p.id)}" aria-pressed="${p.id === editingId}"><img src="${mediaSrc(p.photo)}" alt=""><span>${esc(p.title)}<small>${p.hidden ? 'Скрыт · ' : '№ ' + CatalogOrder.position(products, p.id) + ' · '}${priceLabel(p)} · ${CatalogSizes.complete(p, byId) ? 'Размер указан' : 'Нужны замеры'}</small></span></button>`
        )
        .join('') ||
      '<p class="editor-list-empty">Нет работ по этому запросу. Измените поиск или снимите фильтр размеров.</p>';
  }
  function photos() {
    const cover = el('editorCover');
    cover.hidden = !draftPhotos.length;
    if (draftPhotos.length) cover.src = mediaSrc(draftPhotos[0]);
    else cover.removeAttribute('src');
    el('editorPhotos').innerHTML = draftPhotos
      .map(
        (src, i) =>
          `<article><img src="${mediaSrc(src)}" alt="Фото ${i + 1}"><span>${i === 0 ? 'Главное фото' : 'Фото ' + (i + 1)}</span><button type="button" class="photo-cover" data-photo-cover="${i}" ${i === 0 ? 'disabled' : ''}>${i === 0 ? '✓ На обложке' : 'Сделать главным'}</button><div class="photo-reorder"><button type="button" data-photo-move="${i}" data-direction="-1" aria-label="Фото ${i + 1} раньше" ${i === 0 ? 'disabled' : ''}>←</button><button type="button" data-photo-move="${i}" data-direction="1" aria-label="Фото ${i + 1} позже" ${i === draftPhotos.length - 1 ? 'disabled' : ''}>→</button></div><button type="button" class="photo-delete" data-photo-remove="${i}">Удалить фото</button></article>`
      )
      .join('');
    el('undoEditorPhoto').hidden = !removedPhoto;
  }
  function mayLeave() {
    return !dirty || confirm('Есть несохранённые изменения. Отменить их?');
  }
  function select(id) {
    measureFold.open = false;
    el('nextMissingSize').hidden = true;
    el('editorSave').dataset.saved = 'false';
    el('editorSave').textContent = 'Сохранить товар';
    el('editorSaveFeedback').textContent = 'Сохраните изменения, чтобы их увидели все посетители.';
    el('editorSaveFeedback').classList.remove('saved', 'error');
    const p = byId.get(id);
    editingId = id || '';
    sizeEditor.load(p);
    removedPhoto = null;
    draftPhotos = p ? [...p.photos] : [];
    draftCaptions = p ? [...(p.photoCaptions || [])] : [];
    draftVideos = structuredClone(p?.videos || []);
    dirty = false;
    el('editPosition').max = CatalogOrder.visible(products).length + (p && !p.hidden ? 0 : 1);
    el('editPosition').value =
      p && !p.hidden ? CatalogOrder.position(products, id) : el('editPosition').max;
    el('editPosition').disabled = !!p?.hidden;
    el('editNew').checked = !!p?.isNew;
    el('editAvailability').value = p?.availability || 'ask';
    el('editDiscount').checked = !!p?.oldPrice;
    el('editOldPrice').value = p?.oldPrice || '';
    el('editorDiscountFields').hidden = !p?.oldPrice;
    el('editDiscountPercent').value =
      p?.oldPrice && typeof p.price === 'number'
        ? Math.round((1 - p.price / p.oldPrice) * 100)
        : '';
    el('editorFormTitle').textContent = p ? p.title : 'Новая работа';
    el('editTitle').value = p?.title || '';
    el('editKind').value = p?.kind || 'Для дома';
    el('editPurpose').value = p?.purposes || 'home';
    el('editDescription').value = p?.description || '';
    el('editDetails').value = p?.details || '';
    el('editPrice').value = Array.isArray(p?.price) ? p.price[0] : (p?.price ?? '');
    el('editPriceMax').value = Array.isArray(p?.price) ? p.price[1] : '';
    el('editPriceFrom').checked = !!p?.priceFrom;
    el('editEstimate').checked = !!p?.estimate;
    el('editorVisibility').textContent = p?.hidden ? 'Скрыт из каталога' : '';
    el('editorHide').hidden = !p;
    el('editorHide').textContent = p?.hidden ? 'Показать в каталоге' : 'Скрыть из каталога';
    photos();
    videos();
    list();
  }

  const login = document.createElement('dialog');
  login.className = 'editor-login';
  login.innerHTML =
    '<form><p class="eyebrow">МАСТЕРСКАЯ ВЕРЕСНИК</p><h2>Вход для мастера</h2><p>Изменения здесь обновляют сайт для всех посетителей.</p><label>Пароль<input type="password" name="password" autocomplete="current-password" required maxlength="256"></label><p class="login-status" role="status"></p><button class="primary" type="submit">Войти</button><button type="button" class="secondary" data-cancel-login>Отмена</button></form>';
  document.body.append(login);
  async function signIn() {
    const state = await CatalogCloud.request('/api/auth');
    if (!state.configured) throw Error('Нужно завершить подключение редактора в Netlify.');
    if (state.authenticated) return;
    return new Promise((resolve, reject) => {
      const form = login.querySelector('form'),
        msg = login.querySelector('.login-status'),
        button = login.querySelector('[type=submit]');
      msg.textContent = '';
      form.reset();
      login.showModal();
      const cancel = () => {
        login.close();
        reject(Error('Вход отменён.'));
      };
      login.oncancel = (e) => {
        e.preventDefault();
        cancel();
      };
      login.querySelector('[data-cancel-login]').onclick = cancel;
      form.onsubmit = async (e) => {
        e.preventDefault();
        button.disabled = true;
        msg.textContent = 'Входим…';
        try {
          await CatalogCloud.request('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: form.elements.password.value }),
          });
          form.reset();
          login.close();
          resolve();
        } catch (e) {
          msg.textContent = e.message;
        } finally {
          button.disabled = false;
        }
      };
    });
  }
  async function open() {
    if (dialog.open) return;
    try {
      await ready;
      await signIn();
      await CatalogCloud.refresh();
      closeAll();
      el('editorSearch').value = '';
      dialog.querySelector('[data-editor-screen=list]')?.click();
      select(products.find((p) => p.id !== 'any-idea')?.id);
      dialog.showModal();
    } catch (e) {
      toast(e.message);
    }
  }
  const access = el('editorAccess');
  access.addEventListener('click', () => {
    const now = Date.now();
    clicks = now - lastClick < 7000 ? clicks + 1 : 1;
    lastClick = now;
    if (clicks === 5) {
      clicks = 0;
      open();
    }
  });
  const brand = document.querySelector('.header .brand');
  let holdTimer,
    startX,
    startY,
    held = false;
  function cancelHold() {
    clearTimeout(holdTimer);
  }
  brand.addEventListener('pointerdown', (e) => {
    cancelHold();
    held = false;
    if (!e.isPrimary || e.button !== 0) return;
    startX = e.clientX;
    startY = e.clientY;
    holdTimer = setTimeout(() => {
      held = true;
      open();
    }, 1000);
  });
  brand.addEventListener('pointermove', (e) => {
    if (Math.hypot(e.clientX - startX, e.clientY - startY) > 10) cancelHold();
  });
  for (const event of ['pointerup', 'pointercancel', 'pointerleave'])
    brand.addEventListener(event, cancelHold);
  window.addEventListener('blur', cancelHold);
  brand.addEventListener('dragstart', (e) => e.preventDefault());
  brand.addEventListener('contextmenu', (e) => e.preventDefault());
  brand.addEventListener(
    'click',
    (e) => {
      if (held) {
        held = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );
  brand.addEventListener('keydown', (e) => {
    if (e.shiftKey && e.key === 'Enter') {
      e.preventDefault();
      open();
    }
  });
  const close = () => {
    if (!busy && mayLeave()) {
      dirty = false;
      dialog.close();
    }
  };
  el('editorClose').onclick = close;
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  el('editorSearch').oninput = list;
  el('editorNew').onclick = () => {
    if (!busy && mayLeave()) {
      select('');
      el('editTitle').focus();
    }
  };
  el('editorList').onclick = (e) => {
    const b = e.target.closest('[data-edit]');
    if (b && !busy && mayLeave()) select(b.dataset.edit);
  };
  el('editorForm').addEventListener('input', () => (dirty = true));
  el('editorCancel').onclick = () => {
    if (!busy && mayLeave()) select(editingId);
  };
  el('editorPhotos').onclick = (e) => {
    if (busy) return;
    const remove = e.target.closest('[data-photo-remove]'),
      move = e.target.closest('[data-photo-move]'),
      cover = e.target.closest('[data-photo-cover]');
    if (remove) {
      const i = +remove.dataset.photoRemove;
      removedPhoto = { src: draftPhotos[i], caption: draftCaptions[i] || '', index: i };
      draftPhotos.splice(i, 1);
      draftCaptions.splice(i, 1);
      dirty = true;
      photos();
      status(
        draftPhotos.length
          ? 'Фото удалено из черновика. Можно вернуть его кнопкой ниже.'
          : 'Фото удалено. Добавьте новое перед сохранением товара.'
      );
    }
    if (move) {
      const i = +move.dataset.photoMove,
        j = i + Number(move.dataset.direction);
      [draftPhotos[i], draftPhotos[j]] = [draftPhotos[j], draftPhotos[i]];
      [draftCaptions[i], draftCaptions[j]] = [draftCaptions[j] || '', draftCaptions[i] || ''];
      dirty = true;
      photos();
    }
    if (cover) {
      const i = +cover.dataset.photoCover;
      draftPhotos.unshift(draftPhotos.splice(i, 1)[0]);
      draftCaptions.unshift(draftCaptions.splice(i, 1)[0] || '');
      dirty = true;
      photos();
      status('Главное фото выбрано. Сохраните товар.');
    }
  };
  el('undoEditorPhoto').onclick = () => {
    if (!removedPhoto || busy) return;
    draftPhotos.splice(removedPhoto.index, 0, removedPhoto.src);
    draftCaptions.splice(removedPhoto.index, 0, removedPhoto.caption);
    removedPhoto = null;
    dirty = true;
    photos();
    status('Фото возвращено.');
  };
  el('editorFirst').onclick = () => {
    el('editPosition').value = 1;
    dirty = true;
    status('Работа будет первой после сохранения.');
  };
  el('editorHigher').onclick = () => {
    el('editPosition').value = Math.max(1, +el('editPosition').value - 1);
    dirty = true;
  };
  el('editorLower').onclick = () => {
    el('editPosition').value = Math.min(+el('editPosition').max, +el('editPosition').value + 1);
    dirty = true;
  };
  el('editDiscount').onchange = (e) => {
    el('editorDiscountFields').hidden = !e.target.checked;
    dirty = true;
  };
  el('applyDiscount').onclick = () => {
    const old = +el('editOldPrice').value,
      percent = +el('editDiscountPercent').value;
    if (!(old > 0 && percent > 0 && percent < 100)) {
      status('Укажите прежнюю цену и скидку от 1 до 99%.', true);
      return;
    }
    el('editPrice').value = Math.round(old * (1 - percent / 100));
    el('editPriceMax').value = '';
    el('editPriceFrom').checked = false;
    dirty = true;
    status('Новая цена: ' + money(+el('editPrice').value) + '. Сохраните товар.');
  };

  function videos() {
    el('editorVideos').innerHTML = draftVideos
      .map(
        (v, i) =>
          `<article class="editor-video-row"><img src="${mediaSrc(v.poster)}" alt="Обложка видео"><div><label>Название ролика<input type="text" maxlength="150" data-video-title="${i}" value="${esc(v.title)}"></label><label class="editor-toggle"><input type="checkbox" data-video-home="${i}" ${v.home ? 'checked' : ''}> В блок «Из мастерской»</label><button type="button" data-video-remove="${i}">Удалить видео</button><span class="editor-help"> · ${durationLabel(v.duration)}</span></div></article>`
      )
      .join('');
  }
  el('editorVideos').addEventListener('input', (e) => {
    if (busy) return;
    const t = e.target;
    if (t.hasAttribute('data-video-title')) draftVideos[+t.dataset.videoTitle].title = t.value;
    if (t.hasAttribute('data-video-home')) draftVideos[+t.dataset.videoHome].home = t.checked;
    dirty = true;
  });
  el('editorVideos').onclick = (e) => {
    const b = e.target.closest('[data-video-remove]');
    if (b && !busy) {
      draftVideos.splice(+b.dataset.videoRemove, 1);
      dirty = true;
      videos();
      status('Видео убрано из черновика. Для сохранения нажмите «Сохранить товар».');
    }
  };
  function readFileData(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(Error('Не удалось прочитать файл.'));
      r.readAsDataURL(file);
    });
  }
  async function videoFile(file) {
    if (!['video/mp4', 'video/webm'].includes(file.type) || file.size > 60 * 1024 * 1024)
      throw Error('Выберите MP4 или WebM до 60 МБ.');
    const url = URL.createObjectURL(file),
      v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'auto';
    try {
      const capture = await new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(Error('Видео не открывается в этом браузере. Попробуйте MP4 (H.264).')),
          15000
        );
        v.onerror = () => {
          clearTimeout(timer);
          reject(Error('Формат видео не поддерживается. Попробуйте MP4 (H.264).'));
        };
        v.onloadeddata = () => {
          v.onloadeddata = null;
          v.currentTime = Math.min(1, Math.max(0, (v.duration || 0) / 3));
          if (v.currentTime === 0) captureFrame();
        };
        const captureFrame = () => {
          try {
            const c = document.createElement('canvas'),
              ratio = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight));
            c.width = Math.round(v.videoWidth * ratio);
            c.height = Math.round(v.videoHeight * ratio);
            c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
            clearTimeout(timer);
            resolve({
              poster: c.toDataURL('image/webp', 0.9),
              duration: Number.isFinite(v.duration) ? v.duration : 0,
            });
          } catch {
            clearTimeout(timer);
            reject(Error('Не удалось подготовить обложку.'));
          }
        };
        v.onseeked = captureFrame;
        v.src = url;
      });
      return {
        ...capture,
        src: await readFileData(file),
        title: file.name.replace(/\.[^.]+$/, ''),
        home: false,
      };
    } finally {
      v.pause();
      v.removeAttribute('src');
      v.load();
      URL.revokeObjectURL(url);
    }
  }
  el('editVideos').onchange = async (e) => {
    if (busy) return;
    const files = [...e.target.files];
    if (files.length + draftVideos.length > 8) {
      status('Не больше 8 видео у товара.', true);
      e.target.value = '';
      return;
    }
    lock(true);
    status('Подготавливаю видео и обложки…');
    try {
      for (const file of files) {
        draftVideos.push(await videoFile(file));
        dirty = true;
      }
      videos();
      status('Видео добавлены. Сохраните товар.');
    } catch (error) {
      videos();
      status(error.message, true);
    } finally {
      e.target.value = '';
      lock(false);
    }
  };
  async function imageFile(file) {
    if (
      !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) ||
      file.size > 25 * 1024 * 1024
    )
      throw Error('Выберите JPG, PNG или WebP до 25 МБ.');
    const bitmap = await createImageBitmap(file);
    try {
      const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height)),
        canvas = document.createElement('canvas');
      canvas.width = Math.round(bitmap.width * ratio);
      canvas.height = Math.round(bitmap.height * ratio);
      canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.9);
    } finally {
      bitmap.close();
    }
  }
  function lock(value) {
    busy = value;
    dialog.querySelector('.editor-layout').inert = value;
    dialog.querySelector('.editor-tools').inert = value;
    el('editorSave').textContent = value
      ? 'Сохраняю…'
      : el('editorSave').dataset.saved === 'true'
        ? '✓ Опубликовано для всех!'
        : 'Сохранить товар';
    el('editorForm').setAttribute('aria-busy', String(value));
    el('editorSave').disabled = value;
    el('editorHide').disabled = value;
    el('editPhotos').disabled = value;
    el('editVideos').disabled = value;
    el('editorImport').disabled = value;
  }
  el('editPhotos').onchange = async (e) => {
    if (busy) return;
    const files = [...e.target.files];
    if (files.length + draftPhotos.length > 20) {
      status('Не больше 20 фотографий у одного товара.', true);
      e.target.value = '';
      return;
    }
    lock(true);
    status('Подготавливаю фотографии…');
    try {
      for (const file of files) {
        draftPhotos.push(await imageFile(file));
        draftCaptions.push('');
      }
      dirty = true;
      photos();
      status('Фотографии добавлены. Сохраните товар.');
    } catch (error) {
      photos();
      dirty = true;
      status(error.message, true);
    } finally {
      e.target.value = '';
      lock(false);
    }
  };
  el('editorForm').onsubmit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!draftPhotos.length) {
      status('Добавьте хотя бы одну фотографию.', true);
      return;
    }
    const lo = el('editPrice').value,
      hi = el('editPriceMax').value;
    if (hi !== '' && (lo === '' || +hi < +lo)) {
      status('Верхняя цена должна быть не меньше основной.', true);
      return;
    }
    if (
      el('editDiscount').checked &&
      (lo === '' || hi !== '' || el('editPriceFrom').checked || !(+el('editOldPrice').value > +lo))
    ) {
      status('Для скидки укажите одну текущую цену ниже прежней, без диапазона и «от».', true);
      return;
    }
    const prior = byId.get(editingId),
      id = editingId || 'work-' + Date.now().toString(36),
      item = {
        ...(prior || {}),
        sizeRows: sizeEditor.read(),
        id,
        title: el('editTitle').value.trim(),
        kind: el('editKind').value.trim(),
        purposes: el('editPurpose').value,
        description: el('editDescription').value.trim(),
        details: el('editDetails').value.trim(),
        price: lo === '' ? null : hi === '' ? +lo : [+lo, +hi],
        priceFrom: el('editPriceFrom').checked,
        estimate: el('editEstimate').checked,
        videos: structuredClone(draftVideos),
        photos: [...draftPhotos],
        photo: draftPhotos[0],
        photoCaptions: [...draftCaptions],
        hidden: prior?.hidden || false,
        isNew: el('editNew').checked,
        availability: el('editAvailability').value,
        oldPrice: el('editDiscount').checked ? +el('editOldPrice').value : null,
      };
    let next = products.map((p) => (p.id === id ? item : p));
    if (!prior) next.push(item);
    next = CatalogOrder.move(next, id, el('editPosition').value);
    lock(true);
    try {
      const valid = validate({ version: 1, products: next });
      await persist(valid);
      apply(valid);
      select(id);
      status(
        'Опубликовано для всех! ' +
          new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) +
          ' · Общий каталог обновлён.'
      );
    } catch (error) {
      status(
        'Не удалось сохранить: ' +
          error.message +
          '. Правки остаются в форме. При конфликте скачайте черновик перед обновлением.',
        true
      );
    } finally {
      lock(false);
    }
  };
  el('editorHide').onclick = async () => {
    if (busy || !editingId || !mayLeave()) return;
    const id = editingId,
      next = products.map((p) => (p.id === id ? { ...p, hidden: !p.hidden } : p));
    lock(true);
    try {
      await persist(next);
      apply(next);
      select(id);
      status(
        byId.get(id).hidden
          ? 'Товар скрыт. Его можно вернуть этой же кнопкой.'
          : 'Товар снова виден в каталоге.'
      );
    } catch (e) {
      status('Не удалось сохранить изменение.', true);
    } finally {
      lock(false);
    }
  };
  function download(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type })),
      a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  el('editorExport').onclick = () => {
    download(
      JSON.stringify({ version: 1, exportedAt: new Date().toISOString(), products }, null, 2),
      'veresnik-catalog.json',
      'application/json'
    );
    status('Каталог сохранённых товаров скачан. Несохранённая форма в него не входит.');
  };

  el('editorImport').onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (busy || !mayLeave()) {
      e.target.value = '';
      return;
    }
    lock(true);
    try {
      if (file.size > 300 * 1024 * 1024) throw Error('Файл каталога слишком большой.');
      const next = validate(JSON.parse(await file.text()));
      if (
        !confirm(
          'Заменить текущий каталог данными из файла? Резервная копия текущего каталога будет скачана.'
        )
      )
        return;
      download(
        JSON.stringify({ version: 1, products }, null, 2),
        'veresnik-catalog-backup.json',
        'application/json'
      );
      await persist(next);
      apply(next);
      select(next.find((p) => p.id !== 'any-idea')?.id);
      status('Каталог загружен и сохранён.');
    } catch (error) {
      status('Не удалось загрузить каталог: ' + error.message, true);
    } finally {
      lock(false);
      e.target.value = '';
    }
  };

  // All fields, including novelty and order, are committed together.
  el('editNew').addEventListener('change', () => {
    dirty = true;
    status('Метка изменена. Нажмите «Сохранить товар», чтобы опубликовать.');
  });
  el('editorLocalBackup').onclick = async () => {
    try {
      const old = await load();
      if (!old) return status('Старых локальных правок в этом браузере нет.');
      download(JSON.stringify(old, null, 2), 'veresnik-local-backup.json', 'application/json');
      status('Старые правки скачаны. Их можно просмотреть и загрузить через «Загрузить каталог».');
    } catch (e) {
      status('Не удалось прочитать локальную копию.', true);
    }
  };
  el('editorRefresh').onclick = async () => {
    if (busy || !mayLeave()) return;
    try {
      await CatalogCloud.refresh();
      select(editingId);
      status('Загружена актуальная общая версия.');
    } catch (e) {
      status(e.message, true);
    }
  };
  el('editorLogout').onclick = async () => {
    if (busy || !mayLeave()) return;
    try {
      await CatalogCloud.request('/api/auth', { method: 'DELETE' });
      dirty = false;
      dialog.close();
      toast('Вы вышли из редактора.');
    } catch (e) {
      status(e.message, true);
    }
  };
  // A draft export protects unsaved input before conflict recovery.
  const draftButton = document.createElement('button');
  draftButton.type = 'button';
  draftButton.textContent = 'Скачать черновик формы';
  el('editorSave').after(draftButton);
  draftButton.onclick = () => {
    const p = {
      ...(byId.get(editingId) || {}),
      id: editingId || 'draft',
      sizeRows: sizeEditor.read(),
      title: el('editTitle').value,
      description: el('editDescription').value,
      details: el('editDetails').value,
      kind: el('editKind').value,
      purposes: el('editPurpose').value,
      photos: draftPhotos,
      photo: draftPhotos[0],
      photoCaptions: draftCaptions,
      videos: draftVideos,
      isNew: el('editNew').checked,
      price:
        el('editPrice').value === ''
          ? null
          : el('editPriceMax').value === ''
            ? +el('editPrice').value
            : [+el('editPrice').value, +el('editPriceMax').value],
      oldPrice: el('editDiscount').checked ? +el('editOldPrice').value : null,
      priceFrom: el('editPriceFrom').checked,
      estimate: el('editEstimate').checked,
      availability: el('editAvailability').value,
    };
    let next = products.map((x) => (x.id === p.id ? p : x));
    if (!byId.has(p.id)) next.push(p);
    download(
      JSON.stringify(
        { version: 1, products: CatalogOrder.move(next, p.id, el('editPosition').value) },
        null,
        2
      ),
      'veresnik-draft.json',
      'application/json'
    );
  };
  window.addEventListener('beforeunload', (e) => {
    if (dirty || busy) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
  const nextMissing = document.createElement('button');
  nextMissing.id = 'nextMissingSize';
  nextMissing.type = 'button';
  nextMissing.textContent = 'Следующая работа без размеров →';
  nextMissing.hidden = true;
  el('editorSave').after(nextMissing);
  nextMissing.onclick = () => {
    if (busy || !mayLeave()) return;
    const pending = products.filter(
      (p) => p.id !== editingId && p.id !== 'any-idea' && !CatalogSizes.complete(p, byId)
    );
    const next = pending.find((p) => !p.hidden) || pending[0];
    if (next) {
      select(next.id);
      measureFold.open = true;
      dialog.querySelector('.measure-editor input').focus();
    }
  };
  const toolsGroup = document.createElement('details');
  toolsGroup.className = 'owner-more';
  toolsGroup.innerHTML = '<summary>Управление каталогом</summary><div></div>';
  el('editorNew').after(toolsGroup);
  for (const id of [
    'editorRefresh',
    'editorExport',
    'editorImport',
    'editorLocalBackup',
    'editorLogout',
  ]) {
    const control = el(id);
    toolsGroup.lastElementChild.append(id === 'editorImport' ? control.closest('label') : control);
  }
  function fold(title, controls) {
    const group = document.createElement('details');
    group.className = 'editor-fold';
    const head = document.createElement('summary');
    head.textContent = title;
    group.append(head);
    controls[0].before(group);
    group.append(...controls);
    return group;
  }
  const position = dialog.querySelector('.editor-position');
  el('editorForm').querySelector('.editor-save').before(position);
  fold('Положение в каталоге', [position]);
  const mediaStart = dialog.querySelector('.editor-photo-head'),
    media = [];
  for (let node = mediaStart; node; node = node.nextElementSibling) {
    media.push(node);
    if (node.id === 'editorVideos') break;
  }
  fold('Фотографии и видео', media);
  const secondary = fold('Другие действия', [el('editorHide'), el('editorCancel'), draftButton]);
  secondary.classList.add('editor-secondary-actions');
  dialog.querySelector('.editor-form-head').after(el('editTitle').closest('label'));
  const measurePanel = dialog.querySelector('.measure-editor');
  dialog.querySelector('.editor-merch').after(measurePanel);
  const measureFold = fold('Размеры изделия', [measurePanel]);
  measurePanel.querySelector('header').remove();
  el('editorForm').addEventListener(
    'invalid',
    (e) => {
      const group = e.target.closest('details');
      if (group) group.open = true;
    },
    true
  );
  fold('Описание и особенности', [
    el('editDescription').closest('label'),
    el('editDetails').closest('label'),
  ]);
  ready = CatalogCloud.ready;
})();
