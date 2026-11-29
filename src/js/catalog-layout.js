// Fill the first available column, using catalog order to break ties.
// Keep cards in the DOM order used by the editor and keyboard navigation.
(() => {
  const grid = document.getElementById('productGrid');
  if (!grid || !window.ResizeObserver) return;

  let pending = 0;
  function schedule() {
    if (!pending) pending = requestAnimationFrame(layout);
  }

  function layout() {
    pending = 0;
    const cards = Array.from(grid.children);
    if (!cards.length) {
      grid.classList.remove('compact-columns');
      grid.style.removeProperty('height');
      return;
    }

    const style = getComputedStyle(grid);
    const columns = style.gridTemplateColumns.trim().split(/\s+/).length;
    const gapX = parseFloat(style.columnGap) || 0;
    const gapY = parseFloat(style.rowGap) || 0;
    const width = (grid.clientWidth - (columns - 1) * gapX) / columns;
    if (width <= 0) return;

    grid.style.setProperty('--work-width', width + 'px');
    grid.classList.add('compact-columns');
    const heights = cards.map((card) => card.offsetHeight);
    const next = Array(columns).fill(0);
    for (const [index, card] of cards.entries()) {
      const top = Math.min(...next);
      const column = next.indexOf(top);
      card.style.left = column * (width + gapX) + 'px';
      card.style.top = top + 'px';
      next[column] = top + heights[index] + gapY;
    }
    grid.style.height = Math.max(0, Math.max(...next) - gapY) + 'px';
  }

  const cardSizes = new ResizeObserver(schedule);
  function watchCards() {
    cardSizes.disconnect();
    for (const card of grid.children) cardSizes.observe(card);
    schedule();
  }
  new MutationObserver(watchCards).observe(grid, { childList: true });
  let previousWidth = -1;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === previousWidth) return;
    previousWidth = entry.contentRect.width;
    schedule();
  }).observe(grid);
  window.addEventListener('resize', schedule, { passive: true });
  watchCards();
})();
