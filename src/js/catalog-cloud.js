'use strict';
window.CatalogCloud = (() => {
  let revision = null,
    available = false,
    inFlight = null;
  const uploaded = new Map();
  async function request(path, options = {}) {
    let r;
    try {
      r = await fetch(path, {
        credentials: 'same-origin',
        cache: 'no-store',
        ...options,
        headers: { ...options.headers },
        signal: AbortSignal.timeout(options.method === 'PUT' ? 90000 : 30000),
      });
    } catch {
      throw Error('Нет связи с сервером. Правки не опубликованы; повторите сохранение.');
    }
    let data;
    try {
      data = await r.json();
    } catch {
      throw Error('Сервер редактора ещё не подключён к этому сайту.');
    }
    if (!r.ok) {
      const e = Error(data.error || 'Ошибка сервера');
      e.status = r.status;
      throw e;
    }
    return data;
  }
  function display(c) {
    products.splice(0, products.length, ...c.products);
    byId.clear();
    products.forEach((p) => byId.set(p.id, p));
    for (const id of Object.keys(selection.items)) if (!byId.has(id)) delete selection.items[id];
    renderCatalog();
    renderWorkshop();
    save();
    if (document.querySelector('#productDialog[open]') && byId.has(currentProduct?.id))
      renderProductSizes(byId.get(currentProduct.id));
    if (document.querySelector('#bagDialog[open]')) renderBag();
  }
  async function refresh(show = true) {
    const c = await request('/api/catalog');
    if (!Array.isArray(c.products) || typeof c.revision !== 'string')
      throw Error('Сервер вернул неверный каталог.');
    const changed = revision !== c.revision;
    revision = c.revision;
    available = true;
    if (show && changed) display(c);
    return c;
  }
  async function upload(src, onProgress) {
    if (!src.startsWith('data:')) return src;
    if (uploaded.has(src)) return uploaded.get(src);
    const blob = await (await fetch(src)).blob();
    const ext = {
      'image/webp': 'webp',
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
    }[blob.type];
    if (!ext) throw Error('Формат файла не поддерживается.');
    const buffer = await blob.arrayBuffer();
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('');
    const path = '/api/upload?id=' + hash + '&ext=' + ext;
    const size = 2 * 1024 * 1024;
    for (let i = 0; i < Math.ceil(blob.size / size); i++) {
      onProgress?.('Загружаю файл: ' + Math.round(((i * size) / blob.size) * 100) + '%');
      await request(path + '&part=' + i, {
        method: 'PUT',
        body: blob.slice(i * size, (i + 1) * size),
      });
    }
    const result = await request(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ size: blob.size }),
    });
    uploaded.set(src, result.url);
    return result.url;
  }
  async function publish(list, onProgress) {
    if (inFlight) throw Error('Дождитесь завершения предыдущего сохранения.');
    if (revision === null) throw Error('Сначала загрузите общий каталог.');
    const action = (async () => {
      const next = structuredClone(list);
      for (const p of next) {
        p.photos = await Promise.all(p.photos.map((x) => upload(x, onProgress)));
        p.photo = p.photos[0];
        for (const v of p.videos || []) {
          v.src = await upload(v.src, onProgress);
          v.poster = await upload(v.poster, onProgress);
        }
      }
      onProgress?.('Публикую каталог…');
      const c = await request('/api/catalog', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision, products: next }),
      });
      revision = c.revision;
      return c.products;
    })();
    inFlight = action;
    try {
      return await action;
    } finally {
      inFlight = null;
    }
  }
  const ready = refresh().catch((e) => {
    available = false;
    return { error: e.message };
  });
  // Open visitors update on return to the tab; never replace an unsaved editor form.
  async function check() {
    if (document.hidden || document.querySelector('#workshopEditor[open]') || inFlight) return;
    try {
      await refresh();
    } catch {}
  }
  document.addEventListener('visibilitychange', check);
  setInterval(check, 60000);
  return {
    ready,
    refresh,
    save: publish,
    request,
    get available() {
      return available;
    },
  };
})();
