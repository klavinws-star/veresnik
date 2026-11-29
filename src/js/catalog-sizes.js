(function (root) {
  const limit = 20;
  const hearth = [
    { label: 'Кочерга', ref: 'forge' },
    { label: 'Совок', ref: 'hearth-shovel' },
    { label: 'Щётка', ref: 'hearth-brush' },
  ];
  function rows(product) {
    return product?.sizeRows ?? (product?.id === 'hearth-set' ? hearth : []);
  }
  function validate(input) {
    if (!Array.isArray(input) || input.length > limit)
      throw Error('Проверьте размеры: до 20 строк на работу.');
    return input.map((row) => {
      if (!row || typeof row.label !== 'string' || row.label.length > 80)
        throw Error('Проверьте подпись размера.');
      const label = row.label.trim();
      if (row.ref !== undefined) {
        if (typeof row.ref !== 'string' || !/^[\w-]{1,100}$/.test(row.ref))
          throw Error('Проверьте ссылку на изделие.');
        return { label, ref: row.ref };
      }
      if (typeof row.value !== 'string' || !row.value.trim() || row.value.length > 120)
        throw Error('Проверьте значение размера.');
      if (input.length > 1 && !label)
        throw Error('Проверьте подписи: укажите, к какому изделию относится каждый размер.');
      return { label, value: row.value.trim() };
    });
  }
  function display(product, catalog) {
    return rows(product).flatMap((row) => {
      if (!row.ref) return [{ label: row.label || 'Изделие', value: row.value }];
      const part = catalog.get(row.ref);
      if (!part) return [{ label: row.label || 'Предмет набора', value: '' }];
      // A component sold only in a set can have a hidden standalone card.
      const name = row.label || (part.hidden ? 'Предмет набора' : part.title);
      const measures = rows(part).filter((child) => !child.ref && child.value);
      return measures.length
        ? measures.map((child) => ({
            label: child.label ? name + ' · ' + child.label : name,
            value: child.value,
          }))
        : [{ label: name, value: '' }];
    });
  }
  function complete(product, catalog) {
    const measures = display(product, catalog);
    return measures.length > 0 && measures.every((row) => row.value);
  }
  const api = { limit, rows, validate, display, complete };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CatalogSizes = api;
})(globalThis);
