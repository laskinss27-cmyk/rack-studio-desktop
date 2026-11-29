import { catalog, typeNames, placementError, firstFree, usedUnits, demoRack, validateImport, planEquipmentMove, compactKinds, shelfDevices } from './model.js';
import { installRackDrag } from './drag.js';
import { createRackWizard } from './rack-wizard.js';
import { shelfEditorFields, bindShelfEditor, readShelfDevices, renderShelfContents, renderShelfSpecification, shelfDeviceCount, rowCountFields } from './shelf.js';
const $ = selector => document.querySelector(selector);
const rackWizard = createRackWizard($('#rack-dialog'));
const iconPaths = {
  plus: '<path d="M12 5v14M5 12h14"/>', close: '<path d="m6 6 12 12M18 6 6 18"/>',
  rack: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h8M8 17h8"/>',
  settings: '<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3"/><circle cx="15" cy="17" r="3"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/>', upload: '<path d="M12 16V4m-4 4 4-4 4 4M5 16v4h14v-4"/>',
  print: '<path d="M7 8V3h10v5M7 16H4V9h16v7h-3"/><path d="M7 13h10v8H7zM16 10h1"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 2-2.5 2-2.5 4m0 3v.1"/>',
  shield: '<path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6zM8 12l3 3 5-6"/>',
  video: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4m-4 4h4"/>',
  network: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M5 11v2m4-2v2m4-2v2m4-2v2"/>',
  patch: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M5 10h3v4H5zm5 0h3v4h-3zm5 0h3v4h-3z"/>',
  router: '<rect x="3" y="11" width="18" height="9" rx="2"/><path d="M6 11V3m12 8V3M7 16h1m4 0h5"/>',
  cable: '<path d="M3 5h18v14H3zM7 8v8m5-8v8m5-8v8"/>',
  shelf: '<path d="M3 5v14h18V5M6 15h12"/>', power: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="m13 7-4 6h5l-3 5"/>',
  plug: '<rect x="2" y="7" width="20" height="10" rx="2"/><circle cx="8" cy="12" r="2"/><circle cx="16" cy="12" r="2"/>',
  panel: '<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M5 12h.1m14 0h.1"/>',
  box: '<path d="m12 3 9 5v9l-9 5-9-5V8zm0 10v9M3 8l9 5 9-5M8 5l9 5"/>',
  search: '<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>', back: '<path d="m14 5-7 7 7 7"/>', trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>',
  arrow: '<path d="M5 12h14m-5-5 5 5-5 5"/>', cursor: '<path d="m5 3 14 10-7 1-3 7z"/>',
};
function icon(name, extra = '') { return `<svg class="icon ${extra}" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconPaths[name] || iconPaths.box}</svg>`; }
const esc = text => String(text ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const KEY = 'rack-studio-v1';
let racks, loadError = false;
try { const saved = localStorage.getItem(KEY); racks = saved ? validateImport(JSON.parse(saved)) : [demoRack()]; } catch { racks = [demoRack()]; loadError = true; }
let activeId = racks[0].id, selectedId = null, selectedUnit = null, filter = '', category = 'Все', editingRackId = null, undoAction = null, toastTimer;
const rack = () => racks.find(r => r.id === activeId);
const uid = () => crypto.randomUUID();
function toast(message, undo = null) {
  clearTimeout(toastTimer); undoAction = undo;
  $('#toast-message').textContent = message; $('#undo').hidden = !undo; $('#toast').hidden = false;
  if (!undo) toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 7000);
}
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify({ version: 1, racks })); $('#save-status').textContent = 'Сохранено локально'; $('#save-status').parentElement.classList.remove('save-failed'); }
  catch { $('#save-status').textContent = 'Не сохранено · скачайте копию'; $('#save-status').parentElement.classList.add('save-failed'); toast('Не удалось сохранить изменения. Скачайте копию через «Экспорт».'); }
}
function render() {
  const r = rack(), used = usedUnits(r);
  $('#rack-count').textContent = racks.length;
  $('#rack-list').innerHTML = racks.map((item, index) => `<button class="rack-nav ${item.id === activeId ? 'active' : ''}" data-rack="${esc(item.id)}" ${item.id === activeId ? 'aria-current="true"' : ''}><span class="nav-rack-icon">${icon('rack')}</span><span class="nav-copy"><strong>${esc(item.site)}</strong><small>${esc(item.name)}</small></span><span class="nav-number">${String(index + 1).padStart(2, '0')}</span></button>`).join('');
  $('#object-breadcrumb').textContent = r.site;
  $('#rack-name').textContent = r.name; $('#rack-location').textContent = `${r.site}  /  ${r.location || 'Расположение не указано'}`;
  $('#demo-badge').hidden = !r.demo;
  $('#rack-settings').innerHTML = `${esc(typeNames[r.type])}<b>${r.units}U</b><span>${r.width} × ${r.depth} мм</span>${icon('settings')}`;
  $('#equipment-summary').innerHTML = `<span class="status-dot"></span> Элементов: <strong>${r.items.length + shelfDeviceCount(r.items)}</strong><span class="footer-divider">/</span>Свободно: <strong>${r.units - used}U</strong>`;
  renderRack(); renderInspector(); renderSpecification();
}
function hardwareFace(item) {
  const vents = '<span class="vents" aria-hidden="true"></span>';
  if (['switch', 'patch', 'router'].includes(item.kind)) return `<div class="hardware-ports" aria-hidden="true">${Array.from({ length: item.kind === 'router' ? 5 : 12 }, () => '<i></i>').join('')}</div><span class="hardware-led" aria-hidden="true"></span>`;
  if (item.kind === 'organizer') return '<div class="cable-slots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
  if (item.kind === 'ups') return `<span class="ups-screen" aria-hidden="true">230<span>V</span></span>${vents}<span class="power-ring" aria-hidden="true"></span>`;
  if (item.kind === 'pdu') return '<div class="outlets" aria-hidden="true"><i>••</i><i>••</i><i>••</i><i>••</i><i>••</i></div>';
  if (item.kind === 'blank') return vents;
  return `${vents}<span class="nvr-leds" aria-hidden="true"><i></i><i></i><i></i></span><span class="power-ring" aria-hidden="true"></span>`;
}
function renderRack() {
  const r = rack();
  const rows = Array.from({ length: r.units }, (_, index) => {
    const unit = r.units - index;
    const item = r.items.find(i => unit >= i.start && unit < i.start + i.height);
    return { unit, item };
  });
  $('#rack-scene').innerHTML = `<div class="rack-dimension"><span></span><b>${r.units}U</b><span></span></div><div class="rack-assembly ${r.type === 'open' ? 'open-rack' : ''}"><div class="rack-top"><span class="rack-wordmark">RACK <b>STUDIO</b></span><span class="top-vents" aria-hidden="true"></span><span class="rack-size">${r.units}U / 19″</span></div><div class="rack-unit-grid" style="--units:${r.units}"><div class="unit-numbers">${rows.map(({ unit }) => `<span>${String(unit).padStart(2, '0')}</span>`).join('')}</div><div class="mount-rail left-rail" aria-hidden="true">${rows.map(() => '<span><i></i><i></i><i></i></span>').join('')}</div><div class="equipment-grid">${rows.map(({ unit, item }) => item ? '' : `<button class="empty-unit ${selectedUnit === unit ? 'unit-selected' : ''}" data-unit="${unit}" style="grid-row:${r.units - unit + 1}" aria-label="Добавить оборудование на юнит ${unit}"><span>+</span><small>${selectedUnit === unit ? 'Нажмите для выбора устройств' : 'Свободный юнит'}</small></button>`).join('')}${r.items.map(item => { const c = catalog.find(c => c.id === item.kind); return `<button class="equipment ${esc(item.kind)} color-${c.color} ${selectedId === item.id ? 'selected' : ''} ${item.height === 1 ? 'single-unit' : ''}" style="grid-row:${r.units - item.start - item.height + 2} / span ${item.height}" data-equipment="${esc(item.id)}" aria-label="${esc(item.name)}, ${esc(item.model)}, U${item.start}${item.height > 1 ? '–' + (item.start + item.height - 1) : ''}. Редактировать"><i class="rack-screw screw-tl" aria-hidden="true"></i><i class="rack-screw screw-tr" aria-hidden="true"></i><span class="equipment-copy"><span class="equipment-type">${esc(item.name)}</span><strong>${esc(item.model || 'Модель не указана')}</strong></span><span class="hardware-detail">${hardwareFace(item)}</span><span class="equipment-unit">${item.height}U</span></button>`; }).join('')}</div><div class="mount-rail right-rail" aria-hidden="true">${rows.map(() => '<span><i></i><i></i><i></i></span>').join('')}</div></div><div class="rack-base"><span></span><i aria-hidden="true"></i><span></span></div><span class="rack-foot foot-left" aria-hidden="true"></span><span class="rack-foot foot-right" aria-hidden="true"></span></div><div class="width-dimension"><span></span><b>${r.width} мм</b><span></span></div>`;
  renderShelfContents($('#rack-scene'), r.items);
  $('#rack-scene').querySelectorAll('[data-equipment]').forEach(button => { button.draggable = true; button.title = 'Перетащите на другой юнит или нажмите, чтобы изменить свойства'; });
  $('#canvas-instruction').innerHTML = `${icon('cursor')} ${selectedUnit ? `Выбран U${selectedUnit}. Нажмите на юнит для выбора устройств` : 'Перетащите оборудование в стойку или нажмите на юнит'}`;
}
function equipmentFields(item, prefix = '') {
  return `${rowCountFields(item, prefix === 'modal')}<label>Тип устройства<select name="kind">${catalog.map(c => `<option value="${c.id}" ${c.id === 'device-row' ? 'hidden disabled' : ''} ${c.id === item.kind ? 'selected' : ''}>${c.name}</option>`).join('')}</select></label><label>Название<input name="name" required maxlength="100" value="${esc(item.name)}" placeholder="Название устройства"></label><label>Модель<input name="model" maxlength="120" value="${esc(item.model)}" placeholder="Производитель и модель"></label><div class="form-grid two"><label>Высота, U<input name="height" type="number" required min="1" max="${rack().units}" step="1" value="${item.height}"></label><label>Нижний юнит<input name="start" type="number" required min="1" max="${rack().units}" step="1" value="${item.start}"></label></div><p class="field-note">Юниты считаются снизу вверх. Устройство высотой 2U в позиции 17 займёт U17–U18.</p><label>Заметки<textarea name="notes" rows="3" maxlength="1000" placeholder="IP-адрес, назначение, детали монтажа…">${esc(item.notes)}</textarea></label>${shelfEditorFields(item)}`;
}
function renderInspector() {
  const r = rack(), used = usedUnits(r), item = r.items.find(i => i.id === selectedId);
  if (item) {
    $('#inspector-content').innerHTML = `<div class="inspector-heading"><button class="text-button" id="back-catalog">${icon('back')} Библиотека</button><span class="eyebrow">U${item.start}${item.height > 1 ? '–' + (item.start + item.height - 1) : ''}</span></div><div class="selected-device-icon color-${catalog.find(c => c.id === item.kind).color}">${icon(catalog.find(c => c.id === item.kind).icon)}</div><h2 class="editor-title">Свойства устройства</h2><p class="inspector-subtitle">Измените модель или место в стойке.</p><form id="edit-equipment-form">${equipmentFields(item)}<p class="form-error" role="alert" id="edit-equipment-error"></p><button class="button primary full-width" type="submit">Сохранить изменения</button></form><button class="text-button delete-button" id="delete-equipment">${icon('trash')} Удалить из стойки</button>`;
    $('#edit-equipment-form').addEventListener('submit', saveEquipmentEdit);
    bindShelfEditor($('#edit-equipment-form'));
    $('#back-catalog').onclick = () => { selectedId = null; renderRack(); renderInspector(); $('#catalog-search').focus({ preventScroll: true }); };
    $('#delete-equipment').onclick = () => { const snapshot = structuredClone(r.items); r.items = r.items.filter(i => i.id !== item.id); selectedId = null; persist(); render(); $('#catalog-search').focus({ preventScroll: true }); toast('Устройство удалено из стойки', () => { r.items = snapshot; activeId = r.id; persist(); render(); }); };
    return;
  }
  $('#inspector-content').innerHTML = `<div class="inspector-heading"><h2>Оборудование</h2><span class="count">${catalog.filter(c => c.id !== 'device-row').length}</span></div><p class="inspector-subtitle">Перетащите устройство в стойку.</p><label class="search-field">${icon('search')}<input id="catalog-search" type="search" placeholder="Найти оборудование" aria-label="Найти оборудование" value="${esc(filter)}"></label><div class="category-tabs" aria-label="Категории оборудования">${['Все', 'Сеть', 'Питание', 'Аксессуары'].map(c => `<button class="category-tab ${c === category ? 'active' : ''}" data-category="${c}" aria-pressed="${c === category}">${c}</button>`).join('')}</div>${selectedUnit ? `<div class="placement-hint">Место установки <strong>U${selectedUnit}</strong><button class="icon-button" id="clear-unit" aria-label="Сбросить выбранный юнит">${icon('close')}</button></div>` : ''}<div id="catalog-items"></div><div class="capacity"><div class="capacity-title"><span>Заполнение стойки</span><strong>${Math.round(used / r.units * 100)}<small>%</small></strong></div><div class="capacity-bar" role="meter" aria-label="Заполнение стойки" aria-valuemin="0" aria-valuemax="${r.units}" aria-valuenow="${used}"><span style="width:${used / r.units * 100}%"></span></div><div class="capacity-legend"><span><i class="legend-dot occupied"></i> Занято ${used}U</span><span>Свободно ${r.units - used}U</span></div></div><div class="inspector-tip">${icon('help')}<p>Любое устройство можно подписать, переместить и дополнить заметками.</p></div>`;
  renderCatalogItems();
  $('.inspector').scrollTop = 0;
  $('#catalog-search').oninput = e => { filter = e.target.value; renderCatalogItems(); };
  $('#clear-unit')?.addEventListener('click', () => { selectedUnit = null; renderRack(); renderInspector(); });
}
function renderCatalogItems() {
  const items = catalog.filter(c => c.id !== 'device-row' && (category === 'Все' || c.category === category) && `${c.name} ${c.category}`.toLowerCase().includes(filter.toLowerCase().trim()));
  $('#catalog-items').innerHTML = items.length ? items.map(c => `<button class="catalog-item" data-add="${c.id}"><span class="catalog-icon color-${c.color}">${icon(c.icon)}</span><span class="catalog-copy"><strong>${c.name}</strong><small>${c.category} <span>·</span> ${c.height}U</small></span><span class="catalog-plus">${icon('plus')}</span></button>`).join('') : '<div class="empty-search">Ничего не найдено.<br>Попробуйте другое название или категорию «Все».</div>';
  $('#catalog-items').querySelectorAll('[data-add]').forEach(button => { button.draggable = true; button.title = 'Перетащите в стойку или нажмите, чтобы указать параметры'; });
}
function placeDraggedEquipment({ item, start, rackId }) {
  const r = rack();
  if (r.id !== rackId) return;
  const existing = item.id ? r.items.find(i => i.id === item.id) : null;
  if (item.id && !existing) return;
  const plan = planEquipmentMove(r, existing || item, start);
  if (plan.error) { toast(plan.error); return; }
  start = plan.start;
  if (existing?.start === start) return;
  const snapshot = structuredClone(r.items);
  if (existing) plan.positions.forEach(position => { r.items.find(other => other.id === position.id).start = position.start; });
  const placed = existing || { ...item, id: uid(), model: '', notes: '', start };
  if (placed.kind === 'device-row' && !placed.devices) placed.devices = [null, null];
  placed.start = start;
  if (!existing) r.items.push(placed);
  selectedId = placed.id; selectedUnit = null;
  persist(); render();
  $('.inspector').scrollTop = 0;
  if (!existing) $('#edit-equipment-form input[name="model"]').focus({ preventScroll: true });
  const range = placed.height > 1 ? `U${start}–U${start + placed.height - 1}` : `U${start}`;
  toast(`Устройство ${existing ? 'перемещено' : 'установлено'}: ${placed.name} · ${range}`, () => {
    r.items = snapshot; activeId = r.id; selectedId = null; selectedUnit = null; persist(); render();
  });
}
function readItem(form, original = {}) {
  const data = new FormData(form);
  const item = { ...original, kind: form.elements.kind.value, name: String(data.get('name')).trim(), model: String(data.get('model')).trim(), height: Number(data.get('height')), start: Number(data.get('start')), notes: String(data.get('notes')).trim() };
  if (item.kind === 'device-row') item.devices = readShelfDevices(form); else delete item.devices;
  return item;
}
function placeOnShelf({ kind, shelfId, side, rackId }) {
  const r = rack(), shelf = r.items.find(item => item.id === shelfId && item.kind === 'device-row');
  if (r.id !== rackId || !shelf || !compactKinds.includes(kind) || !Number.isInteger(side) || side < 0 || side >= shelfDevices(shelf).length) return;
  if (shelfDevices(shelf)[side]) { toast('Это место в ряду уже занято.'); return; }
  const snapshot = structuredClone(r.items);
  shelf.devices = [...shelfDevices(shelf)];
  shelf.devices[side] = { kind, name: catalog.find(c => c.id === kind).name, model: '', notes: '' };
  selectedId = shelf.id; selectedUnit = null; persist(); render();
  const model = $(`#edit-equipment-form [name="device-${side}-model"]`);
  model.focus();
  toast(`Устройство добавлено на место №${side + 1}. Укажите модель.`, () => {
    r.items = snapshot; activeId = r.id; selectedId = null; persist(); render();
  });
}
function saveEquipmentEdit(event) {
  event.preventDefault(); const r = rack(), item = r.items.find(i => i.id === selectedId), updated = readItem(event.target, item);
  const error = !updated.name ? 'Введите название устройства.' : placementError(r, updated, item.id);
  if (error) { $('#edit-equipment-error').textContent = error; return; }
  r.items[r.items.indexOf(item)] = updated; persist(); render(); $('#edit-equipment-form [name="row-count"]').focus({ preventScroll: true }); toast('Изменения сохранены');
}
function openEquipment(kind) {
  const r = rack(), c = catalog.find(c => c.id === kind), free = firstFree(r, c.height);
  if (free === null && selectedUnit === null) { toast(`Нет свободного места для ${c.height}U. Освободите юниты или измените высоту устройства.`); }
  const start = selectedUnit !== null ? Math.max(1, selectedUnit - c.height + 1) : (free ?? 1);
  $('#equipment-position').textContent = `U${selectedUnit ?? start}`;
  $('#equipment-fields').innerHTML = equipmentFields({ kind, name:c.name, model:'', height:c.height, start, notes:'' }, 'modal');
  bindShelfEditor($('#equipment-form'));
  $('#equipment-error').textContent = '';
  $('#equipment-dialog').showModal();
  $('#equipment-form [name="row-count"][value="1"]').focus();
}
$('#equipment-dialog').addEventListener('close', () => {
  if (selectedUnit !== null) $(`[data-unit="${selectedUnit}"]`)?.focus({ preventScroll: true });
});
function openRack(edit = false) {
  if (!edit && racks.length >= 100) { toast('Можно хранить до 100 стоек.'); return; }
  const r = edit ? rack() : { name: '', site: '', location: '', type: 'floor', units: 18, width: 600, depth: 800 };
  editingRackId = edit ? r.id : null;
  rackWizard.open(r, { edit, canDelete: edit && racks.length > 1 });
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const dialog = document.querySelector('dialog[open]');
  if (!dialog) return;
  const controls = [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href]')].filter(el => el.getClientRects().length);
  const first = controls[0], last = controls.at(-1);
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
});
function renderSpecification() {
  const r = rack();
  $('#specification').innerHTML = `<h2>Спецификация · ${esc(r.name)}</h2><p>${esc(r.site)} · ${esc(typeNames[r.type])} ${r.units}U · ${r.width} × ${r.depth} мм</p><div class="table-scroll"><table><thead><tr><th>Юниты</th><th>Устройство</th><th>Модель</th><th>Высота</th><th>Заметки</th></tr></thead><tbody>${[...r.items].sort((a, b) => b.start - a.start).map(i => `<tr><td>U${i.start}${i.height > 1 ? '–' + (i.start + i.height - 1) : ''}</td><td>${esc(i.name)}</td><td>${esc(i.model || '—')}</td><td>${i.height}U</td><td>${esc(i.notes || '—')}</td></tr>`).join('') || '<tr><td colspan="5">Оборудование ещё не установлено</td></tr>'}</tbody></table></div>`;
  renderShelfSpecification($('#specification'), r.items);
}
document.addEventListener('click', e => {
  const rackNav = e.target.closest('[data-rack]');
  if (rackNav) { activeId = rackNav.dataset.rack; selectedId = null; selectedUnit = null; render(); }
  const equipment = e.target.closest('[data-equipment]');
  if (equipment) { selectedId = equipment.dataset.equipment; selectedUnit = null; renderRack(); renderInspector(); $('#back-catalog').focus({ preventScroll: true }); if (matchMedia('(max-width: 760px)').matches) $('.inspector').scrollIntoView({ behavior: 'instant', block: 'start' }); }
  const unit = e.target.closest('[data-unit]');
  if (unit) { selectedUnit = Number(unit.dataset.unit); selectedId = null; renderRack(); renderInspector(); openEquipment('custom'); }
  const add = e.target.closest('[data-add]'); if (add) openEquipment(add.dataset.add);
  const tab = e.target.closest('[data-category]');
  if (tab) { category = tab.dataset.category; renderInspector(); $(`[data-category="${category}"]`).focus(); }
  if (e.target.closest('.close-dialog')) { const dialog = e.target.closest('dialog'); dialog.close(); }
});
$('#rack-form').addEventListener('submit', e => {
  e.preventDefault(); const form = e.target, data = new FormData(form);
  const fields = { name: data.get('name').trim(), site: data.get('site').trim(), location: data.get('location').trim(), type: data.get('type'), units: Number(data.get('units')), width: Number(data.get('width')), depth: Number(data.get('depth')) };
  if (!fields.name || !fields.site) { $('#rack-error').textContent = 'Введите название стойки и объекта.'; return; }
  if (editingRackId) {
    const r = racks.find(r => r.id === editingRackId);
    if (r.items.some(i => i.start + i.height - 1 > fields.units)) { $('#rack-error').textContent = 'Оборудование выходит за новую высоту стойки. Сначала переместите его ниже.'; return; }
    Object.assign(r, fields, { demo: false });
  } else { const r = { ...fields, id: uid(), items: [], demo: false }; racks.push(r); activeId = r.id; }
  selectedId = null; selectedUnit = null; persist(); render(); $('#rack-dialog').close(); toast('Стойка сохранена');
});
$('#equipment-form').addEventListener('submit', e => {
  e.preventDefault(); const item = readItem(e.target, { id: uid() });
  const error = !item.name ? 'Введите название устройства.' : placementError(rack(), item);
  if (error) { $('#equipment-error').textContent = error; return; }
  rack().items.push(item); selectedId = item.id; selectedUnit = null; persist(); render(); $('#equipment-dialog').close(); $('#back-catalog').focus({ preventScroll: true }); toast('Устройство установлено в стойку');
});
$('#delete-rack').onclick = () => {
  if (!editingRackId || racks.length === 1) return;
  const index = racks.findIndex(r => r.id === editingRackId), removed = racks[index];
  racks.splice(index, 1); activeId = racks[Math.min(index, racks.length - 1)].id;
  selectedId = null; selectedUnit = null; persist(); render(); $('#rack-dialog').close(); $('#new-rack').focus({ preventScroll: true });
  toast('Стойка удалена', () => { racks.splice(index, 0, removed); activeId = removed.id; persist(); render(); });
};
$('#new-rack').innerHTML = `${icon('plus')} Новая стойка`;
$('#new-rack').onclick = () => openRack();
$('#edit-rack').innerHTML = icon('settings'); $('#edit-rack').onclick = () => openRack(true);
$('#rack-settings').onclick = () => openRack(true);
$('#export').innerHTML = `${icon('download')} Экспорт`;
$('#export').onclick = () => {
  const blob = new Blob([JSON.stringify({ version: 1, racks }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = `rack-studio-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  toast('Копия всех стоек подготовлена к скачиванию');
};
$('#print').innerHTML = `${icon('print')} Печать`; $('#print').onclick = async () => {
  try {
    const message = await window.rackStudioDesktop.print();
    if (message) toast(message);
  } catch {
    toast('Не удалось открыть печать.');
  }
};
$('#show-list').onclick = () => { const panel = $('#specification'); panel.hidden = !panel.hidden; $('#show-list').setAttribute('aria-expanded', String(!panel.hidden)); if (!panel.hidden) panel.scrollIntoView({ behavior: 'instant', block: 'start' }); };
$('#show-list').setAttribute('aria-expanded', 'false');
$('#import-button').innerHTML = `${icon('upload')} Загрузить схему`; $('#import-button').onclick = () => $('#import-file').click();
$('#import-file').onchange = async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    if (file.size > 2_000_000) throw new Error('Файл слишком большой. Максимум — 2 МБ.');
    const imported = validateImport(JSON.parse(await file.text()));
    if (racks.length + imported.length > 100) throw new Error('Можно хранить до 100 стоек.');
    const newRacks = imported.map(r => ({ ...r, id: uid(), items: r.items.map(i => ({ ...i, id: uid() })) }));
    racks.push(...newRacks); activeId = newRacks[0].id; selectedId = null; selectedUnit = null; persist(); render(); toast(`Загружено стоек: ${newRacks.length}. Текущие схемы сохранены.`);
  } catch (error) { toast(error instanceof SyntaxError ? 'Не удалось прочитать JSON. Выберите файл экспорта Rack Studio.' : error.message); }
  e.target.value = '';
};
$('#help').innerHTML = icon('help'); $('#help').onclick = () => $('#help-dialog').showModal();
$('#local-icon').innerHTML = icon('shield'); $('#view-icon').innerHTML = icon('rack');
document.querySelectorAll('.icon-button.close-dialog').forEach(button => button.innerHTML = icon('close'));
$('#undo').onclick = () => { const action = undoAction; undoAction = null; if (action) action(); $('#toast').hidden = true; };
$('#toast-close').onclick = () => { $('#toast').hidden = true; undoAction = null; };
// Any new mutation dismisses a stale undo action before it can overwrite later work.
document.addEventListener('submit', () => { undoAction = null; $('#undo').hidden = true; }, true);
installRackDrag({ getRack: rack, catalog, onPlace: placeDraggedEquipment, onShelfPlace: placeOnShelf, onError: message => toast(message) });
render();
if (loadError) toast('Сохранённые данные недоступны. Показан пример. Исходная запись в браузере не перезаписана.');
