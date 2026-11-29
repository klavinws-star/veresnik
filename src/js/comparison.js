(() => {
  'use strict';
  const frame = document.getElementById('comparisonFrame');
  if (!frame) return;
  const range = document.getElementById('comparisonRange'),
    win = document.getElementById('comparisonWindow'),
    before = document.getElementById('comparisonBefore'),
    after = document.getElementById('comparisonAfter'),
    status = document.getElementById('comparisonStatus');
  const pairs = {
    coaster: {
      name: 'Подставка под горячее',
      shape: 'square',
      alt: 'Подставка',
      before:
        'Спилы собраны в композицию. На поверхности ещё заметны следы распила и естественная неровность краёв.',
      after:
        'Чёткий контур, открытый рисунок древесины и ровная поверхность — результат обработки собранного изделия.',
    },
    rabbit: {
      name: 'Заяц из можжевельника',
      shape: 'portrait',
      alt: 'Заяц',
      before:
        'Из отдельных спилов складывается знакомый силуэт. Впереди — работа над контуром и поверхностью собранной фигуры.',
      after:
        'Выразительный силуэт и гладкая поверхность. Природный рисунок становится частью характера готовой вещи.',
    },
  };
  function split(value) {
    const n = Math.max(0, Math.min(100, Number(value)));
    range.value = n;
    frame.style.setProperty('--split', n + '%');
    range.setAttribute('aria-valuetext', `До ${n}%, после ${100 - n}%`);
    frame.querySelector('.tag-before').style.opacity = n < 12 ? '0' : '1';
    frame.querySelector('.tag-after').style.opacity = n > 88 ? '0' : '1';
  }
  range.addEventListener('input', () => split(range.value));
  document
    .querySelectorAll('[data-compare-position]')
    .forEach((b) => b.addEventListener('click', () => split(b.dataset.comparePosition)));
  document.getElementById('comparisonBeforeCopy').textContent = pairs.rabbit.before;
  document.getElementById('comparisonAfterCopy').textContent = pairs.rabbit.after;
  let active = 'rabbit',
    token = 0;
  const cache = new Map();
  function preload(src) {
    if (!cache.has(src))
      cache.set(
        src,
        new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(src);
          img.onerror = () => {
            cache.delete(src);
            reject(new Error('image'));
          };
          img.src = src;
        })
      );
    return cache.get(src);
  }
  document.querySelectorAll('[data-compare]').forEach((button) =>
    button.addEventListener('click', async () => {
      const key = button.dataset.compare;
      if (key === active) {
        token++;
        win.removeAttribute('aria-busy');
        status.textContent = '';
        return;
      }
      const current = ++token;
      const p = pairs[key];
      status.textContent = 'Загружаем фотографии…';
      win.setAttribute('aria-busy', 'true');
      try {
        const sources = await Promise.all(
          ['before', 'after'].map((s) => preload(`assets/compare-${key}-${s}.png`))
        );
        if (current !== token) return;
        before.src = sources[0];
        after.src = sources[1];
        before.alt = p.alt + ' до обработки';
        after.alt = p.alt + ' после обработки';
        win.dataset.shape = p.shape;
        document.getElementById('comparisonName').textContent = p.name;
        document.getElementById('comparisonBeforeCopy').textContent = p.before;
        document.getElementById('comparisonAfterCopy').textContent = p.after;
        document
          .querySelectorAll('[data-compare]')
          .forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
        active = key;
        split(50);
        status.textContent = 'Выбрано: ' + p.name;
      } catch {
        if (current === token)
          status.textContent = 'Не удалось загрузить фотографии. Нажмите на изделие ещё раз.';
      } finally {
        if (current === token) win.removeAttribute('aria-busy');
      }
    })
  );
})();
