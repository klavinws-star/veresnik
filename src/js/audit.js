const imageSizes = {
  'approved-emblem.png': [459, 467],
  'idea-atelier.png': [1536, 1024],
  'ildar-approved.png': [1451, 1084],
  'ildar-portrait.jpg': [664, 879],
  'juniper-berries-photo.jpg': [3888, 2592],
  'juniper-crosscut.jpg': [2048, 1536],
  'juniper-cutout.png': [1024, 1535],
  'juniper-grove.jpg': [5184, 3456],
  'juniper-photo.jpg': [4928, 2871],
  'juniper-real.jpg': [1334, 2000],
  'juniper-trunk.jpg': [3672, 4896],
  'juniper-wood.jpg': [1776, 924],
  'master.webp': [1280, 830],
  'panel-original.png': [971, 1619],
  'rabbit-original.png': [941, 1672],
  'squirrel-original.png': [1145, 1374],
  'texture.webp': [1600, 1000],
  'v2-01.webp': [941, 1672],
  'v2-02.webp': [1086, 1448],
  'v2-03.webp': [941, 1672],
  'v2-04.webp': [1448, 1086],
  'v2-05.webp': [1536, 1024],
  'v2-06.webp': [941, 1672],
  'v2-07.webp': [940, 1672],
  'v2-08.webp': [1086, 1448],
  'v2-09.webp': [1167, 1347],
  'v2-10.webp': [1086, 1448],
  'v2-11.webp': [1086, 1448],
  'v2-12.webp': [1086, 1448],
  'v2-13.webp': [1086, 1448],
  'v2-14.webp': [1122, 1402],
  'v2-15.webp': [1086, 1448],
  'v2-16.webp': [1086, 1448],
  'v2-17.webp': [1086, 1448],
  'v2-18.webp': [1086, 1448],
  'v2-19.webp': [1086, 1448],
  'v2-20.webp': [1122, 1402],
  'v2-21.webp': [1122, 1402],
  'v2-22.webp': [1122, 1402],
  'v2-23.webp': [1086, 1448],
  'v2-24.webp': [1086, 1448],
  'v2-25.webp': [1086, 1448],
  'v2-26.webp': [1086, 1448],
  'v2-27.webp': [971, 1619],
  'v2-28.webp': [971, 1619],
  'v2-29.webp': [971, 1619],
  'v2-30.webp': [971, 1619],
  'v2-31.webp': [971, 1619],
  'v2-32.webp': [971, 1619],
  'v2-33.webp': [941, 1672],
  'v2-34.webp': [941, 1672],
  'v2-35.webp': [941, 1672],
  'v2-36.webp': [941, 1672],
  'v2-37.webp': [941, 1672],
  'v2-38.webp': [941, 1672],
  'v2-39.webp': [1086, 1448],
  'v2-40.webp': [1024, 1536],
  'v2-41.webp': [1086, 1448],
  'v2-42.webp': [1448, 1086],
  'v2-43.webp': [1024, 1536],
  'v2-44.webp': [1086, 1448],
  'v2-45.webp': [1086, 1448],
  'v2-46.webp': [1145, 1374],
  'v2-47.webp': [1448, 1086],
  'v2-48.webp': [941, 1672],
  'veresnik-wordmark.png': [2070, 268],
};
('use strict');
// Catalog galleries use native scrolling. Dragging never opens a product.
card = function (p) {
  const idea = p.id === 'any-idea',
    photos = idea ? ['idea-atelier.png'] : p.photos,
    multi = photos.length > 1;
  return `<article class="product-card ${idea ? 'card-idea' : ''}" data-card="${p.id}"><div class="catalog-gallery" role="group" aria-label="${escapeHTML(p.title)} — фотографии"><div class="catalog-rail" data-rail="${p.id}">${photos.map((src, i) => `<button class="catalog-slide" data-product="${p.id}" data-gallery-index="${i}" aria-label="${escapeHTML('Рассмотреть ' + p.title + ' · фото ' + (i + 1))}" ${i ? 'tabindex="-1"' : ''}><img src="${mediaSrc(src)}" width="${imageSizes[src]?.[0] || 800}" height="${imageSizes[src]?.[1] || 1000}" alt="${escapeHTML(p.photoCaptions?.[i] || p.title)}" loading="lazy" decoding="async" draggable="false"></button>`).join('')}</div>${multi ? `<div class="catalog-gallery-controls"><button data-slide-step="-1" aria-label="Предыдущее фото: ${escapeHTML(p.title)}">←</button><span class="gallery-dots" aria-hidden="true">${photos.map((_, i) => `<i class="${i ? '' : 'active'}"></i>`).join('')}</span><span class="gallery-index" aria-live="polite">1 / ${photos.length}</span><button data-slide-step="1" aria-label="Следующее фото: ${escapeHTML(p.title)}">→</button></div>` : ''}</div><div class="card-copy">${p.videos?.length ? `<button class="card-video-link" data-product-video="${p.id}"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5v14l11-7Z" fill="currentColor"/></svg> Смотреть видео <span>${p.videos.length}</span></button>` : ''}<div class="product-badges">${productBadges(p)}</div><span class="card-kind">${escapeHTML(idea ? 'ВАША ИДЕЯ' : p.kind)}</span><button class="card-title" data-product="${p.id}">${escapeHTML(p.title)}</button>${idea ? '' : catalogSizeHint(p)}<div class="card-bottom"><div class="card-price">${priceMarkup(p)}<small>${p.estimate ? 'Предварительная оценка' : idea ? 'Обсудим с мастером' : p.id === 'candles-small' ? 'За набор · ориентир' : 'За штуку · ориентир'}</small></div><button class="card-add" ${idea ? 'data-product="any-idea"' : `data-add="${p.id}" aria-pressed="false"`} aria-label="${escapeHTML(idea ? 'Предложить свою идею' : 'Добавить в подборку: ' + p.title)}">${idea ? 'Обсудить' : '+'}</button></div></div></article>`;
};
function mountCatalogGalleries() {
  $$('.catalog-gallery').forEach((g) => {
    const rail = g.querySelector('.catalog-rail'),
      slides = [...rail.children];
    let active = 0,
      start = null,
      blockUntil = 0,
      frame = 0;
    function sync() {
      active = Math.max(
        0,
        Math.min(slides.length - 1, Math.round(rail.scrollLeft / Math.max(1, rail.clientWidth)))
      );
      const img = slides[0].querySelector('img');
      const iw = img.naturalWidth || Number(img.getAttribute('width')),
        ih = img.naturalHeight || Number(img.getAttribute('height'));
      if (iw) rail.style.height = (rail.clientWidth * ih) / iw + 'px';
      slides.forEach((s, i) => (s.tabIndex = i === active ? 0 : -1));
      g.querySelectorAll('.gallery-dots i').forEach((el, i) =>
        el.classList.toggle('active', i === active)
      );
      const count = g.querySelector('.gallery-index');
      if (count) count.textContent = `${active + 1} / ${slides.length}`;
    }
    rail.addEventListener(
      'scroll',
      () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(sync);
      },
      { passive: true }
    );
    rail.querySelectorAll('img').forEach((i) => i.addEventListener('load', sync));
    rail.addEventListener('pointerdown', (e) => {
      start = { x: e.clientX, y: e.clientY };
    });
    rail.addEventListener(
      'pointermove',
      (e) => {
        if (start && (Math.abs(e.clientX - start.x) > 9 || Math.abs(e.clientY - start.y) > 9))
          blockUntil = Date.now() + 600;
      },
      { passive: true }
    );
    rail.addEventListener('pointerup', (e) => {
      if (start && Math.abs(e.clientX - start.x) > 35 && e.pointerType === 'mouse')
        rail.scrollTo({
          left: (active + (e.clientX < start.x ? 1 : -1)) * rail.clientWidth,
          behavior: 'smooth',
        });
      start = null;
    });
    rail.addEventListener('pointercancel', () => {
      start = null;
      blockUntil = Date.now() + 600;
    });
    rail.addEventListener(
      'click',
      (e) => {
        if (Date.now() < blockUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      },
      true
    );
    g.querySelectorAll('[data-slide-step]').forEach((b) =>
      b.addEventListener('click', () => {
        const n = (active + Number(b.dataset.slideStep) + slides.length) % slides.length;
        rail.scrollTo({
          left: n * rail.clientWidth,
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        });
      })
    );
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(sync);
      ro.observe(rail);
      rail._resizeObserver = ro;
    }
    sync();
  });
}
const catalogBeforeAudit = renderCatalog;
renderCatalog = function () {
  $$('.catalog-rail').forEach((r) => r._resizeObserver?.disconnect());
  catalogBeforeAudit();
  mountCatalogGalleries();
};
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-custom-set]')) {
    closeAll();
    location.hash = 'custom';
    $('#ideaText').value = 'Хочу набор подставок: формы, количество и рисунок обсудим.';
    $('#ideaText').focus({ preventScroll: true });
  }
});
// Keyboard gallery navigation does not capture editing keys in forms.
$('#productDialog').addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') {
    $('#prevPhoto').click();
    e.preventDefault();
  }
  if (e.key === 'ArrowRight') {
    $('#nextPhoto').click();
    e.preventDefault();
  }
});
// Retain focus in the quantity control after removing or decrementing a row.
$('#bagItems').addEventListener(
  'click',
  (e) => {
    const r = e.target.closest('[data-remove]');
    if (r)
      requestAnimationFrame(() =>
        ($('#bagItems [data-qty]') || $('#bagIdea')).focus({ preventScroll: true })
      );
  },
  true
);
// Make return navigation explicit on narrow phones.
$('#bagDialog [data-return-catalog]').setAttribute('aria-label', 'Вернуться к каталогу');
renderCatalog();
