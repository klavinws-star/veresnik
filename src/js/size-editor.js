'use strict';
function mountMeasureFields(line, initial) {
  const raw = line.querySelector('[data-size-value]');
  const custom = raw.closest('label');
  const schemes = [
    ['Ш × В', 'Ширина', 'Высота'],
    ['Д × Ш × В', 'Длина', 'Ширина', 'Высота'],
    ['Ø', 'Диаметр'],
    ['Ø × Т', 'Диаметр', 'Толщина'],
    ['Д', 'Длина'],
  ];
  const ui = document.createElement('div');
  ui.className = 'measure-fields';
  ui.innerHTML =
    '<div class="measure-choice"><label>Как измеряем<select class="scheme"></select></label><label>Единицы<select class="unit"><option>см</option><option>мм</option><option>м</option></select></label></div><div class="measure-numbers"></div>';
  custom.before(ui);
  const method = ui.querySelector('.scheme'),
    unit = ui.querySelector('.unit'),
    fields = ui.lastElementChild;
  schemes.forEach(([key, ...names]) => method.add(new Option(names.join(' × '), key)));
  method.add(new Option('Своя запись', 'custom'));
  raw.value = initial;
  let values = [],
    customText = initial;
  if (initial) {
    method.value = 'custom';
    const match = initial.match(/^(.+?): ([0-9., ×]+) (см|мм|м)$/);
    const scheme =
      match &&
      schemes.find((s) => s[0] === match[1] && s.length - 1 === match[2].split(' × ').length);
    if (scheme) {
      method.value = scheme[0];
      values = match[2].split(' × ');
      unit.value = match[3];
      customText = '';
    }
  }
  let previous = method.value;
  const memories = new Map();
  function sync() {
    if (method.value === 'custom') return;
    const inputs = [...fields.querySelectorAll('input')];
    const numbers = inputs.map((i) => i.value.trim());
    const active =
      numbers.some(Boolean) || Boolean(line.querySelector('[data-size-label]').value.trim());
    inputs.forEach((i, n) =>
      i.setCustomValidity(
        !active ||
          (/^\d{1,6}([.,]\d{1,3})?$/.test(numbers[n]) && Number(numbers[n].replace(',', '.')) > 0)
          ? ''
          : 'Введите положительное число.'
      )
    );
    raw.value = numbers.some(Boolean)
      ? method.value + ': ' + numbers.join(' × ') + ' ' + unit.value
      : '';
  }
  function draw(numbers) {
    const scheme = schemes.find((s) => s[0] === method.value);
    custom.hidden = !!scheme;
    unit.closest('label').hidden = !scheme;
    fields.replaceChildren();
    if (!scheme) {
      raw.value = customText;
      return;
    }
    scheme.slice(1).forEach((name, i) => {
      if (i) {
        const x = document.createElement('span');
        x.textContent = '×';
        x.setAttribute('aria-hidden', 'true');
        fields.append(x);
      }
      const label = document.createElement('label'),
        input = document.createElement('input');
      input.inputMode = 'decimal';
      input.maxLength = 10;
      input.placeholder = '0';
      input.value = numbers[i] || '';
      label.append(name, input);
      fields.append(label);
    });
    sync();
  }
  method.addEventListener('input', () => {
    if (previous === 'custom') customText = raw.value;
    else
      memories.set(
        previous,
        [...fields.querySelectorAll('input')].map((i) => i.value)
      );
    previous = method.value;
    draw(memories.get(previous) || []);
  });
  line.addEventListener('input', sync);
  draw(values);
}
const SizeEditor = {
  mount(dialog, catalog) {
    const panel = document.createElement('section');
    panel.className = 'measure-editor';
    panel.innerHTML = `<header><span class="measure-kicker">КАРТОЧКА ИЗДЕЛИЯ</span><h3>Размеры</h3></header>
      <p>Выберите способ замера и введите числа.</p>
      <div class="measure-rows"></div><div class="measure-actions">
      <button type="button" data-add-measure>＋ Ещё размер</button>
      <button type="button" data-link-measure>Связать с товаром</button></div>
      <details class="measure-help"><summary>Как заполнить размеры набора?</summary><p>Добавьте строку для каждого предмета, например «Слева · круглая». Если предмет уже есть в каталоге, выберите «Связать с товаром». Его замеры будут обновляться в наборе автоматически. Цена и состав заказа задаются отдельно.</p></details>
      <div class="measure-preview"><small>Как увидит покупатель</small><div aria-live="off"></div></div>`;
    dialog.querySelector('#editDetails').closest('label').after(panel);
    const container = panel.querySelector('.measure-rows');
    let ownerId = '';
    function notify() {
      preview();
      panel.dispatchEvent(new Event('input', { bubbles: true }));
    }
    function read() {
      return Array.from(container.children).flatMap((line) => {
        const label = line.querySelector('[data-size-label]').value.trim();
        const source = line.querySelector('[data-size-source]');
        if (source) return [{ label, ref: source.value }];
        const value = line.querySelector('[data-size-value]').value.trim();
        return label || value ? [{ label, value }] : [];
      });
    }
    function preview() {
      const target = panel.querySelector('.measure-preview>div');
      const multiple = read().length > 1;
      for (const line of container.children) {
        const label = line.querySelector('[data-size-label]');
        const value = line.querySelector('[data-size-value]');
        const needsName = value && value.value.trim() && multiple && !label.value.trim();
        label.setCustomValidity(
          needsName ? 'Подпишите предмет, чтобы покупатель различал размеры.' : ''
        );
        if (value)
          value.setCustomValidity(
            value.closest('label').hidden
              ? ''
              : label.value.trim() && !value.value.trim()
                ? 'Укажите размер с единицами или удалите строку.'
                : ''
          );
      }
      target.replaceChildren();
      for (const row of CatalogSizes.display({ sizeRows: read() }, catalog)) {
        const line = document.createElement('div');
        line.textContent = row.label + ' — ' + (row.value || 'Размер уточняется');
        target.append(line);
      }
      if (!target.children.length) target.textContent = 'Размер уточняется у мастера';
      panel.querySelector('[data-add-measure]').disabled =
        container.children.length >= CatalogSizes.limit;
      panel.querySelector('[data-link-measure]').disabled =
        container.children.length >= CatalogSizes.limit;
    }
    function append(row = {}, linked = false) {
      const line = document.createElement('div');
      line.className = 'measure-row';
      line.innerHTML = `<label>Предмет или вариант<input data-size-label maxlength="80" placeholder="Один предмет — можно пропустить"></label>
        <label>${linked ? 'Размеры из карточки<select data-size-source required></select>' : 'Размер с единицами<input data-size-value maxlength="120" placeholder="Например: Ø 18 см или 30 × 20 × 2 см">'}</label>
        <button type="button" class="measure-remove" aria-label="Удалить эту строку размера">Удалить строку</button>`;
      line.querySelector('[data-size-label]').value = row.label || '';
      if (linked) {
        const select = line.querySelector('select');
        select.add(new Option('Выберите изделие…', ''));
        for (const product of catalog.values()) {
          if (product.id === ownerId || product.id === 'any-idea') continue;
          if (product.id !== row.ref && CatalogSizes.rows(product).some((item) => item.ref))
            continue;
          select.add(new Option(product.title + (product.hidden ? ' (скрыт)' : ''), product.id));
        }
        select.value = row.ref || '';
      } else mountMeasureFields(line, row.value || '');
      line.querySelector('button').onclick = () => {
        line.remove();
        if (!container.children.length) append();
        notify();
      };
      container.append(line);
      return line;
    }
    function add(linked) {
      const first = container.firstElementChild;
      if (linked && first && container.children.length === 1 && !read().length) first.remove();
      const line = append({}, linked);
      line.querySelector(linked ? 'select' : '[data-size-label]').focus();
      notify();
    }
    panel.querySelector('[data-add-measure]').onclick = () => add(false);
    panel.querySelector('[data-link-measure]').onclick = () => add(true);
    container.addEventListener('input', preview);
    return {
      read,
      load(product) {
        ownerId = product?.id || '';
        container.replaceChildren();
        const rows = CatalogSizes.rows(product);
        if (rows.length) rows.forEach((row) => append(row, !!row.ref));
        else append();
        preview();
      },
    };
  },
};
