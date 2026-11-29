import { catalog, compactKinds, shelfDevices } from './model.js';
const escape = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const deviceName = kind => catalog.find(c => c.id === kind)?.name || 'Устройство';

export function rowCountFields(item, modal = false) {
  const count = shelfDevices(item).length || 1;
  return modal ? `<fieldset class="placement-mode"><legend>Устройств в одном ряду</legend>${[1,2,3,4,5].map(n => `<label><input type="radio" name="row-count" value="${n}" ${n === count ? 'checked' : ''}><span><b>${n}</b><small>${n === 1 ? 'устройство' : n === 5 ? 'устройств' : 'устройства'}</small></span></label>`).join('')}</fieldset>` : `<label>Устройств в одном ряду<select name="row-count">${[1,2,3,4,5].map(n => `<option value="${n}" ${n === count ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
}
function slotFields(devices) {
  return `<div class="shelf-editor-heading"><span>УСТРОЙСТВА СЛЕВА НАПРАВО</span><span>${devices.length} В РЯДУ</span></div>${devices.map((device, index) => `<fieldset class="shelf-slot-fields" data-row-slot="${index}"><legend><span>${index + 1}</span>Устройство №${index + 1}</legend><label>Тип устройства №${index + 1}<select name="device-${index}-kind" data-previous-kind="${escape(device?.kind || '')}"><option value="">Свободное место</option>${compactKinds.map(kind => `<option value="${kind}" ${device?.kind === kind ? 'selected' : ''}>${deviceName(kind)}</option>`).join('')}</select></label><label>Название №${index + 1}<input name="device-${index}-name" maxlength="100" value="${escape(device?.name || '')}" placeholder="Название устройства"></label><label>Модель №${index + 1}<input name="device-${index}-model" maxlength="120" value="${escape(device?.model || '')}" placeholder="Производитель и модель"></label><label>Заметки №${index + 1}<textarea name="device-${index}-notes" rows="3" maxlength="1000" placeholder="IP-адрес, подключение, назначение…">${escape(device?.notes || '')}</textarea></label></fieldset>`).join('')}<p class="field-note shelf-sizing-note">Все устройства занимают общий ряд. Можно оставить свободные места и заполнить их позже.</p>`;
}
export function shelfEditorFields(item) {
  return `<section class="shelf-editor" data-shelf-editor ${item.kind === 'device-row' ? '' : 'hidden'} aria-label="Устройства в ряду">${slotFields(shelfDevices(item))}</section><p class="field-note row-count-notice" role="status" hidden></p>`;
}
export function readShelfDevices(form) {
  return [...form.querySelectorAll('[data-row-slot]')].map(slot => {
    const index = slot.dataset.rowSlot, kind = form.elements[`device-${index}-kind`].value;
    return kind ? { kind, name: form.elements[`device-${index}-name`].value.trim() || deviceName(kind), model: form.elements[`device-${index}-model`].value.trim(), notes: form.elements[`device-${index}-notes`].value.trim() } : null;
  });
}
export function bindShelfEditor(form) {
  let count = form.elements.kind.value === 'device-row' ? form.querySelectorAll('[data-row-slot]').length : 1;
  let cache = count > 1 ? readShelfDevices(form) : [{ kind: form.elements.kind.value, name: form.elements.name.value, model: form.elements.model.value, notes: form.elements.notes.value }];
  let groupNotes = count > 1 ? form.elements.notes.value : '';
  const editor = form.querySelector('[data-shelf-editor]');
  function update() {
    const active = count > 1;
    editor.hidden = !active;
    form.closest('dialog')?.classList.toggle('dual-shelf-dialog', active);
    for (const key of ['kind','name','model']) form.elements[key].closest('label').hidden = active;
    const notes = form.elements.notes.closest('label');
    notes.classList.add('shelf-notes-field');
    notes.firstChild.textContent = active ? 'Общая заметка к ряду' : 'Заметки';
    if (active && editor.nextElementSibling !== notes) notes.before(editor);
    form.elements.height.closest('label').firstChild.textContent = active ? 'Высота ряда, U' : 'Высота, U';
    for (const slot of editor.querySelectorAll('[data-row-slot]')) {
      const index = slot.dataset.rowSlot, kind = form.elements[`device-${index}-kind`];
      kind.disabled = !active;
      for (const field of ['name','model','notes']) form.elements[`device-${index}-${field}`].disabled = !active || !kind.value;
    }
    const removed = cache.slice(count).flatMap((device,index) => device ? [count + index + 1] : []);
    const notice = form.querySelector('.row-count-notice');
    notice.hidden = !removed.length;
    notice.textContent = `При сохранении будут убраны устройства №${removed.join(', №')}. Увеличьте количество, чтобы вернуть их до сохранения.`;
  }
  form.onchange = event => {
    if (event.target.name === 'row-count') {
      if (count > 1) { groupNotes = form.elements.notes.value; readShelfDevices(form).forEach((device,index) => { cache[index] = device; }); }
      else cache[0] = { kind: form.elements.kind.value, name: form.elements.name.value, model: form.elements.model.value, notes: form.elements.notes.value };
      count = Number(event.target.value);
      if (count > 1) {
        form.elements.kind.value = 'device-row'; form.elements.name.value = 'Устройства в ряду'; form.elements.model.value = ''; form.elements.notes.value = groupNotes;
        editor.innerHTML = slotFields(Array.from({ length: count }, (_,index) => cache[index] || null));
      } else {
        const first = cache[0] || { kind:'custom', name:deviceName('custom'), model:'' };
        form.elements.kind.value = first.kind; form.elements.name.value = first.name; form.elements.model.value = first.model; form.elements.notes.value = first.notes || '';
      }
    }
    const match = event.target.name?.match(/^device-(\d+)-kind$/);
    if (match) {
      const index = match[1], input = form.elements[`device-${index}-name`], kind = event.target.value;
      if (kind && (!input.value.trim() || input.value === deviceName(event.target.dataset.previousKind))) input.value = deviceName(kind);
      event.target.dataset.previousKind = kind;
    }
    update();
  };
  update();
}
function miniFace(kind) {
  return ['switch','router','patch'].includes(kind) ? '<span class="shelf-mini-ports" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' : '<span class="shelf-mini-vents" aria-hidden="true"></span><span class="shelf-mini-led" aria-hidden="true"></span>';
}
export function renderShelfContents(root, items) {
  const buttons = [...root.querySelectorAll('[data-equipment]')];
  for (const item of items.filter(item => item.kind === 'device-row')) {
    const button = buttons.find(el => el.dataset.equipment === item.id), devices = shelfDevices(item);
    button.style.setProperty('--device-count', devices.length);
    button.innerHTML = `<span class="shelf-device-pair">${devices.map((device,index) => `<span data-device-slot="${index}" class="shelf-device ${device ? escape(device.kind) : 'shelf-place-empty'}" title="${escape(`№${index+1}: ${device ? `${device.name}, ${device.model || 'модель не указана'}` : 'свободно'}`)}"><span class="shelf-side-tag">${index+1}</span>${device ? `<span class="shelf-device-label">${escape(device.name)}</span><strong class="shelf-device-model">${escape(device.model || 'Модель не указана')}</strong><span class="shelf-device-face">${miniFace(device.kind)}</span>` : `<span class="shelf-empty-plus">+</span><span class="shelf-empty-text">№${index+1}</span>`}</span>`).join('')}</span>`;
    button.setAttribute('aria-label', `Ряд из ${devices.length} устройств, U${item.start}. ${devices.map((device,index) => `№${index+1}: ${device ? `${device.name}, ${device.model || 'модель не указана'}` : 'свободно'}`).join('. ')}. Редактировать`);
  }
}
export function renderShelfSpecification(root, items) {
  const rows = [...root.querySelectorAll('tbody>tr')];
  [...items].sort((a,b) => b.start-a.start).forEach((item,index) => {
    if (item.kind !== 'device-row') return;
    const children = shelfDevices(item).map((device,slot) => device ? `<tr class="shelf-spec-child"><td>U${item.start} · №${slot+1}</td><td>${escape(device.name)}</td><td>${escape(device.model || '—')}</td><td>В общем ряду</td><td>${escape(device.notes || '—')}</td></tr>` : '').join('');
    rows[index].insertAdjacentHTML('afterend', children);
  });
}
// A row is a layout container, not an additional piece of equipment.
export function shelfDeviceCount(items) { return items.reduce((sum,item) => sum + (item.kind === 'device-row' ? shelfDevices(item).filter(Boolean).length - 1 : 0), 0); }
