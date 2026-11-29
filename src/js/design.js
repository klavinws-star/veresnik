'use strict';
// Enhancements share the existing selection model and never send messages automatically.
let removedItems = null;
function renderSelectionPreview() {
  const chosen = selectedEntries().map(([id]) => id),
    ids = chosen.length ? chosen.slice(0, 3) : ['rabbit', 'mandala', 'squirrel'];
  $('#selectionPreview').innerHTML =
    '<div class="preview-cards">' +
    ids
      .map((id) => {
        const p = byId.get(id);
        if (!p) return '';
        return `<article class="preview-card"><button data-product="${id}" aria-label="${escapeHTML('Рассмотреть ' + p.title)}"><img src="${mediaSrc(p.photo)}" alt="${escapeHTML(p.title)}" loading="lazy"></button><div><h4>${escapeHTML(p.title)}</h4><p>${price(p.price)}${chosen.length ? ' · ' + selection.items[id] + ' шт.' : ''}</p><button class="preview-add" ${chosen.length ? 'data-bag' : `data-add="${id}"`} aria-label="${escapeHTML(chosen.length ? 'Открыть подборку' : 'Добавить ' + p.title)}">${chosen.length ? 'В подборке →' : '+'}</button></div></article>`;
      })
      .join('') +
    '</div>' +
    (selection.idea.trim()
      ? `<div class="preview-custom"><h4>Ваша идея</h4><p>${escapeHTML(selection.idea)}</p></div>`
      : '');
  $('#previewHint').textContent = chosen.length
    ? chosen.length > 3
      ? `В подборке ${chosen.length} работ. Все доступны по кнопке ниже.`
      : 'Можно изменить количество и добавить пожелания.'
    : selection.idea.trim()
      ? 'Ваша идея сохранена. Можно дополнить её работами из каталога.'
      : 'Пока здесь несколько идей для вдохновения. Добавьте то, что понравилось.';
}
const previousUpdateCounts = updateCounts;
const previousAdd = add;
add = function (id) {
  if (id !== 'any-idea') {
    removedItems = null;
    $('#bagUndo').hidden = true;
  }
  previousAdd(id);
};
updateCounts = function () {
  previousUpdateCounts();
  renderSelectionPreview();
  if (currentProduct)
    $('#addProduct').textContent = selection.items[currentProduct.id]
      ? `Добавить ещё · в подборке ${selection.items[currentProduct.id]}`
      : 'Добавить в подборку';
};
const previousRenderBag = renderBag;
renderBag = function () {
  previousRenderBag();
  const n = selectedEntries().map(([id]) => id).length;
  $('#bagSummary').textContent = n ? `Выбрано работ: ${n}` : 'Начните с того, что нравится';
  $('#clearBag').disabled = !n;
};
$('#bagItems').addEventListener(
  'click',
  (e) => {
    const b = e.target.closest('[data-qty]');
    if (b) {
      const id = b.dataset.qty,
        delta = b.dataset.delta;
      requestAnimationFrame(() =>
        $('#bagItems')
          .querySelector(`[data-qty="${id}"][data-delta="${delta}"]`)
          ?.focus({ preventScroll: true })
      );
    }
  },
  true
);
$('#bagItems').addEventListener(
  'click',
  (e) => {
    const b = e.target.closest('[data-remove]');
    if (b) {
      const id = b.dataset.remove;
      removedItems = { [id]: selection.items[id] };
      $('#bagUndo').hidden = false;
    }
  },
  true
);
$('#clearBag').addEventListener('click', () => {
  removedItems = { ...selection.items };
  selection.items = {};
  save();
  renderBag();
  $('#bagUndo').hidden = false;
});
$('#undoBag').addEventListener('click', () => {
  if (removedItems) {
    for (const [id, q] of Object.entries(removedItems))
      selection.items[id] = Math.min(99, (selection.items[id] || 0) + q);
    removedItems = null;
    save();
    renderBag();
  }
  $('#bagUndo').hidden = true;
});
$('#pauseRibbon').addEventListener('click', (e) => {
  const paused = $('.ribbon').classList.toggle('paused');
  e.currentTarget.setAttribute('aria-pressed', paused);
  e.currentTarget.setAttribute(
    'aria-label',
    paused ? 'Продолжить бегущую строку' : 'Приостановить бегущую строку'
  );
  e.currentTarget.textContent = paused ? '▷' : 'Ⅱ';
});
$$('[data-idea-type]').forEach((b) =>
  b.addEventListener('click', () => {
    $$('[data-idea-type]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    const examples = {
      Панно: 'Хочу панно для…',
      Подарок: 'Хочу особенный подарок для…',
      'Для бани': 'Для моей бани хотелось бы…',
    };
    if (!$('#ideaText').value.trim()) $('#ideaText').value = examples[b.dataset.ideaType];
    $('#ideaText').focus();
  })
);
const dock = $('.mobile-dock');
if ('IntersectionObserver' in window)
  new IntersectionObserver(
    (entries) => {
      dock.classList.toggle('visible', !entries[0].isIntersecting);
      dock.inert = entries[0].isIntersecting;
    },
    { threshold: 0 }
  ).observe($('.hero'));
let swipeStart = null;
$('#productPhoto').addEventListener('pointerdown', (e) => {
  swipeStart = { x: e.clientX, y: e.clientY };
});
$('#productPhoto').addEventListener('pointerup', (e) => {
  if (!swipeStart) return;
  const dx = e.clientX - swipeStart.x,
    dy = e.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4)
    (dx < 0 ? $('#nextPhoto') : $('#prevPhoto')).click();
});
renderSelectionPreview();
