'use strict';
function productMedia(p) {
  return [
    ...(p.photos || [p.photo]).map((src, i) => ({
      type: 'photo',
      src,
      title: p.photoCaptions?.[i] || p.title,
    })),
    ...(p.videos || []).map((v) => ({ ...v, type: 'video' })),
  ];
}
function durationLabel(n) {
  return Math.floor((n || 0) / 60) + ':' + String(Math.round(n || 0) % 60).padStart(2, '0');
}
const productVideo = document.createElement('video');
productVideo.id = 'productVideo';
productVideo.controls = true;
productVideo.playsInline = true;
productVideo.preload = 'none';
productVideo.hidden = true;
$('#productPhoto').before(productVideo);
renderPhoto = function () {
  const media = productMedia(currentProduct);
  photoIndex = Math.min(photoIndex, media.length - 1);
  const item = media[photoIndex];
  productVideo.pause();
  productVideo.removeAttribute('src');
  productVideo.load();
  const isVideo = item.type === 'video';
  productVideo.hidden = !isVideo;
  $('#productPhoto').hidden = isVideo;
  if (isVideo) {
    productVideo.src = mediaSrc(item.src);
    productVideo.poster = mediaSrc(item.poster || currentProduct.photo);
    productVideo.setAttribute('aria-label', item.title || currentProduct.title);
  } else {
    $('#productPhoto').src = mediaSrc(item.src);
    $('#productPhoto').alt = item.title;
  }
  $('#photoCaption').textContent = isVideo
    ? item.title || 'Видео изделия'
    : currentProduct.photoCaptions?.[photoIndex] || '';
  $('#photoCount').textContent = `${photoIndex + 1} / ${media.length}`;
  $('#prevPhoto').disabled = media.length < 2;
  $('#nextPhoto').disabled = media.length < 2;
  $('#thumbnails').innerHTML = media
    .map(
      (m, i) =>
        `<button data-photo="${i}" aria-label="${escapeHTML(m.type === 'video' ? 'Видео: ' + m.title : 'Фото ' + (i + 1))}" aria-current="${i === photoIndex}"><img src="${mediaSrc(m.type === 'video' ? m.poster || currentProduct.photo : m.src)}" alt="">${m.type === 'video' ? '<span class="thumb-play"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7Z" fill="currentColor"/></svg></span>' : ''}</button>`
    )
    .join('');
};
$('#productDialog').addEventListener('close', () => {
  productVideo.pause();
  productVideo.removeAttribute('src');
  productVideo.load();
});
const filmDialog = document.createElement('dialog');
filmDialog.id = 'filmDialog';
filmDialog.className = 'film-dialog';
filmDialog.setAttribute('aria-labelledby', 'filmTitle');
filmDialog.innerHTML =
  '<button class="film-close" type="button" aria-label="Закрыть видео">×</button><div class="film-view"><video id="workshopPlayer" controls playsinline preload="none"></video></div><div class="film-info"><p class="eyebrow">ИЗ МАСТЕРСКОЙ</p><h2 id="filmTitle"></h2><p id="filmDescription"></p><div id="filmProducts"></div><p class="film-help">Каждую работу можно добавить в подборку отдельно.</p></div>';
document.body.append(filmDialog);
let workshopClips = [];
function renderWorkshop() {
  workshopClips = [
    ...products.flatMap((p) =>
      (p.videos || []).filter((v) => v.home && !p.hidden).map((v) => ({ ...v, products: [p.id] }))
    ),
    ...(window.SITE_CONFIG.workshopVideos || []),
  ];
  const seen = new Set();
  workshopClips = workshopClips.filter((v) => !seen.has(v.src) && seen.add(v.src));
  $('#workshopFilms').innerHTML = workshopClips
    .map(
      (v, i) =>
        `<article class="film-card"><button type="button" class="film-cover" data-film="${i}" aria-label="Смотреть: ${escapeHTML(v.title)}"><img src="${mediaSrc(v.poster)}" width="512" height="910" alt="Кадр из видео: ${escapeHTML(v.title)}" loading="lazy" decoding="async"><span class="film-play" aria-hidden="true"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7Z" fill="currentColor"/></svg></span><span class="film-duration">${durationLabel(v.duration)}</span></button><div class="film-card-copy"><span class="eyebrow">${String(i + 1).padStart(2, '0')} / ЖИВЫЕ ДЕТАЛИ</span><h3>${escapeHTML(v.title)}</h3><p>${escapeHTML(v.description || 'Природный рисунок, толщина и фактура. Рассмотрите работу в руках мастера.')}</p><button type="button" class="text-link" data-film="${i}">Смотреть видео <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 18 18 6M6 6h12v12" fill="none" stroke="currentColor" stroke-width="1.5"/></svg></button></div></article>`
    )
    .join('');
}
function openFilm(i) {
  const v = workshopClips[i];
  if (!v) return;
  $('#filmTitle').textContent = v.title;
  $('#filmDescription').textContent =
    v.description ||
    'Посмотрите на работу с разных сторон — рисунок каждого спила становится частью целого.';
  $('#filmProducts').innerHTML = (v.products || [])
    .filter((id) => byId.has(id) && !byId.get(id).hidden)
    .map(
      (id) =>
        `<button class="secondary" type="button" data-product="${id}">${escapeHTML(byId.get(id).title)}</button>`
    )
    .join('');
  const player = $('#workshopPlayer');
  player.src = mediaSrc(v.src);
  player.poster = mediaSrc(v.poster);
  showDialog('filmDialog');
  player.play().catch(() => {});
}
filmDialog.querySelector('.film-close').onclick = () => filmDialog.close();
filmDialog.addEventListener('close', () => {
  const v = $('#workshopPlayer');
  v.pause();
  v.removeAttribute('src');
  v.load();
});
filmDialog.addEventListener('click', (e) => {
  if (e.target === filmDialog) filmDialog.close();
});
document.addEventListener('click', (e) => {
  const film = e.target.closest('[data-film]');
  if (film) openFilm(+film.dataset.film);
  const pv = e.target.closest('[data-product-video]');
  if (pv) {
    openProduct(pv.dataset.productVideo);
    photoIndex = currentProduct.photos.length;
    renderPhoto();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    productVideo.pause();
    $('#workshopPlayer').pause();
  }
});
renderWorkshop();
renderCatalog();
