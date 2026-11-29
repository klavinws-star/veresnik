(function (root) {
  function visible(list) {
    return list.filter((p) => !p.hidden && p.id !== 'any-idea');
  }
  function move(list, id, position) {
    const item = list.find((p) => p.id === id);
    if (!item) return list.slice();
    if (item.hidden || id === 'any-idea') return list.slice();
    const rest = list.filter((p) => p.id !== id),
      shown = visible(rest),
      index = Math.max(0, Math.min(shown.length, Math.round(Number(position) || 1) - 1)),
      before = shown[index];
    if (before) rest.splice(rest.indexOf(before), 0, item);
    else if (shown.length) rest.splice(rest.indexOf(shown.at(-1)) + 1, 0, item);
    else rest.unshift(item);
    return rest;
  }
  const api = {
    visible,
    move,
    position: (list, id) => visible(list).findIndex((p) => p.id === id) + 1,
  };
  root.CatalogOrder = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window === 'undefined' ? globalThis : window);
