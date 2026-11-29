'use strict';
function sizeCaption(value) {
  const match = /^(Ш × В|Д × Ш × В|Ø × Т|Ø|Д): (.+)$/.exec(value || '');
  if (!match) return { title: '', value: value || '' };
  const titles = {
    'Ш × В': 'Ширина × высота',
    'Д × Ш × В': 'Длина × ширина × высота',
    'Ø × Т': 'Диаметр × толщина',
    Ø: 'Диаметр',
    Д: 'Длина',
  };
  return { title: titles[match[1]], value: (match[1].startsWith('Ø') ? 'Ø ' : '') + match[2] };
}
function renderProductSizes(product) {
  const box = document.getElementById('productSizes');
  const rows = CatalogSizes.display(product, byId);
  box.replaceChildren();
  const heading = document.createElement('h3');
  heading.textContent = rows.length > 1 ? 'Размеры по предметам' : 'Размер изделия';
  box.append(heading);
  if (!rows.length) {
    const hint = document.createElement('p');
    hint.textContent = 'Размер уточняется у мастера';
    box.append(hint);
    return;
  }
  const list = document.createElement('dl');
  for (const row of rows) {
    const name = document.createElement('dt');
    const measure = document.createElement('dd');
    const size = sizeCaption(row.value);
    name.textContent = [row.label === 'Изделие' && size.title ? '' : row.label, size.title]
      .filter(Boolean)
      .join(' · ');
    measure.textContent = size.value || 'Уточняется';
    list.append(name, measure);
  }
  box.append(list);
}
function catalogSizeHint(product) {
  const rows = CatalogSizes.display(product, byId);
  if (!rows.some((row) => row.value)) return '';
  const summary =
    rows.length === 1
      ? [rows[0].label === 'Изделие' ? '' : rows[0].label, sizeCaption(rows[0].value).value]
          .filter(Boolean)
          .join(' · ')
      : 'Размеры по предметам · ' + rows.length;
  return '<span class="card-measure">' + escapeHTML(summary) + '</span>';
}
