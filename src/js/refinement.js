'use strict';
(() => {
  let contacts = { telegram: '', max: '' },
    contactRevision = null;
  function validLink(value, host) {
    try {
      const u = new URL(value);
      return u.protocol === 'https:' && u.hostname === host && u.pathname.length > 1 ? u.href : '';
    } catch {
      return '';
    }
  }
  function contactLinks() {
    const message = $('#orderText').value;
    $('#sendWhatsApp').href = 'https://wa.me/79511788946?text=' + encodeURIComponent(message);
    const tg = validLink(contacts.telegram, 't.me'),
      max = validLink(contacts.max, 'max.ru');
    $('#sendTelegram').hidden = !tg;
    $('#sendMax').hidden = !max;
    if (tg) {
      const u = new URL(tg);
      u.searchParams.set('text', message);
      $('#sendTelegram').href = u.href;
    }
    if (max) $('#sendMax').href = max;
  }
  $('#prepareOrder').addEventListener('click', contactLinks);
  $('#orderText').addEventListener('input', contactLinks);
  const editor = $('#workshopEditor');
  editor.dataset.screen = 'list';
  editor
    .querySelector('.editor-note')
    .insertAdjacentHTML(
      'afterend',
      '<div class="editor-screen-tabs"><button type="button" data-editor-screen="list" aria-pressed="true">Мои работы</button><button type="button" data-editor-screen="edit" aria-pressed="false">Редактировать</button></div>'
    );
  editor
    .querySelector('.editor-tools')
    .insertAdjacentHTML(
      'afterend',
      '<details class="editor-contact-settings"><summary>Связь с мастером: Telegram и MAX</summary><p class="editor-help">Вставьте личные ссылки на профиль. Пока поле пустое, кнопка не показывается покупателям.</p><label>Telegram<input id="editorTelegram" type="url" placeholder="https://t.me/имя"></label><label>MAX<input id="editorMax" type="url" placeholder="https://max.ru/u/…"></label><button type="button" id="saveContactLinks">Сохранить ссылки</button><p id="contactSaveStatus" role="status" class="editor-help"></p></details>'
    );
  $('#editorTelegram').value = contacts.telegram;
  $('#editorMax').value = contacts.max;
  const contactStatus = $('#contactSaveStatus'),
    saveLinks = $('#saveContactLinks');
  saveLinks.disabled = true;
  saveLinks.insertAdjacentHTML(
    'afterend',
    '<button type="button" id="reloadContactLinks">Загрузить текущие ссылки</button>'
  );
  async function loadContacts() {
    try {
      const c = await CatalogCloud.request('/api/settings');
      contacts = c.settings;
      contactRevision = c.revision;
      window.SITE_CONFIG.telegram = contacts.telegram;
      window.SITE_CONFIG.max = contacts.max;
      $('#editorTelegram').value = contacts.telegram;
      $('#editorMax').value = contacts.max;
      contactLinks();
      saveLinks.disabled = false;
      contactStatus.textContent = 'Эти ссылки видны всем посетителям.';
    } catch (e) {
      contactStatus.textContent = e.message;
    }
  }
  $('#reloadContactLinks').onclick = loadContacts;
  saveLinks.onclick = async () => {
    const tg = $('#editorTelegram').value.trim(),
      max = $('#editorMax').value.trim();
    if ((tg && !validLink(tg, 't.me')) || (max && !validLink(max, 'max.ru'))) {
      contactStatus.textContent = 'Проверьте адрес: https://t.me/… или https://max.ru/…';
      return;
    }
    saveLinks.disabled = true;
    contactStatus.textContent = 'Сохраняю…';
    try {
      const c = await CatalogCloud.request('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ revision: contactRevision, settings: { telegram: tg, max } }),
      });
      contacts = c.settings;
      contactRevision = c.revision;
      window.SITE_CONFIG.telegram = tg;
      window.SITE_CONFIG.max = max;
      contactLinks();
      contactStatus.textContent = '✓ Сохранено для всех посетителей!';
    } catch (e) {
      contactStatus.textContent = e.message;
    } finally {
      saveLinks.disabled = false;
    }
  };
  loadContacts();

  function screen(name) {
    editor.dataset.screen = name;
    editor
      .querySelectorAll('[data-editor-screen]')
      .forEach((b) => b.setAttribute('aria-pressed', b.dataset.editorScreen === name));
    editor.scrollTop = 0;
  }
  editor.addEventListener('click', (e) => {
    const t = e.target.closest('[data-editor-screen]');
    if (t) screen(t.dataset.editorScreen);
    if (e.target.closest('[data-edit],#editorNew')) requestAnimationFrame(() => screen('edit'));
  });
  // Name is useful on mobile even when the visitor starts from the catalog.
  $('#bagComment')
    .closest('label')
    .insertAdjacentHTML(
      'beforebegin',
      '<label class="bag-name">Как к вам обращаться<input id="bagName" autocomplete="given-name" maxlength="100" placeholder="Имя — необязательно"></label>'
    );
  $('#bagName').value = selection.name;
  $('#bagName').addEventListener('input', (e) => {
    selection.name = e.target.value;
    $('#customerName').value = e.target.value;
    save();
  });
  const previousOpenBag = openBag;
  openBag = function () {
    previousOpenBag();
    $('#bagName').value = selection.name;
  };
})();

// Always keep the next step and current total visible beside the basket action.
const renderBagBeforeUsability = renderBag;
renderBag = function () {
  renderBagBeforeUsability();
  const total = document.getElementById('bagFootTotal');
  if (total) total.textContent = totalText();
};
// Optional background audition chosen on the separate design-selection page.
(() => {
  const allowed = [
    '29171330',
    '9629640',
    '8609871',
    '17807979',
    '34042461',
    '35382739',
    '18779097',
    '18630828',
    '33053982',
    '18272151',
  ];
  try {
    const chosen = localStorage.getItem('veresnik-forest-preview');
    if (allowed.includes(chosen)) {
      const section = document.getElementById('featured');
      section.style.setProperty(
        'background',
        `linear-gradient(180deg,#081e15b5,#0a2116ad 55%,#071c14df),url('assets/forest-options/${chosen}.jpg') center/cover no-repeat`,
        'important'
      );
    }
  } catch {}
})();
