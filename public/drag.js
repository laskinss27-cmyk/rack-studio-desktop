import { dragPlacement, planEquipmentMove, compactKinds, shelfDevices } from './model.js';

/** Native mouse drag and drop. Clicking and numeric position fields remain available. */
export function installRackDrag({ getRack, catalog, onPlace, onShelfPlace, onError }) {
  let drag = null, preview = null, suppressClickUntil = 0, announced = '';
  const feedback = document.querySelector('#drag-feedback');
  const instruction = document.querySelector('#canvas-instruction');
  let originalInstruction = '';

  function restoreNeighbors() {
    drag?.neighbors.forEach(({ element, transform }) => {
      element.style.transform = transform;
      element.classList.remove('drag-displaced');
      delete element.dataset.previewStart;
    });
  }
  function hidePreview() { preview?.remove(); preview = null; restoreNeighbors(); }
  function reset() {
    if (!drag) return;
    drag.source.classList.remove('drag-source', 'drag-rack-source');
    delete drag.source.dataset.dragOrigin;
    document.body.classList.remove('rack-dragging');
    instruction.innerHTML = originalInstruction;
    hidePreview(); drag = null; announced = '';
    feedback.textContent = '';
    suppressClickUntil = Date.now() + 250;
  }
  function targetAt(event) {
    const grid = document.querySelector('.equipment-grid');
    if (!drag || !grid || getRack().id !== drag.rackId) return null;
    const r = drag.snapshot;
    const rect = grid.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX >= rect.right || event.clientY < rect.top || event.clientY >= rect.bottom) return null;
    const step = rect.height / r.units;
    const row = Math.floor((event.clientY - rect.top) / step);
    if (!drag.item.id && compactKinds.includes(drag.item.kind)) {
      for (const shelf of r.items.filter(item => item.kind === 'device-row')) {
        const top = r.units - shelf.start - shelf.height + 1;
        if (row < top || row >= top + shelf.height) continue;
        const count = shelfDevices(shelf).length;
        const side = Math.min(count - 1, Math.floor((event.clientX - rect.left) / rect.width * count));
        return { shelfId: shelf.id, side, count, start: shelf.start, height: shelf.height, topRow: top, positions: [], grid, step,
          error: shelfDevices(shelf)[side] ? `Место №${side + 1} занято. Выберите свободное место в ряду.` : '' };
      }
    }
    const position = dragPlacement(r, drag.item, row, drag.grabOffset);
    const plan = planEquipmentMove(r, drag.item, position.start);
    return { ...position, ...plan, topRow: r.units - plan.start - drag.item.height + 1, grid, step };
  }
  function showPreview(target) {
    if (!preview) {
      preview = document.createElement('div');
      preview.className = 'drag-preview'; preview.setAttribute('aria-hidden', 'true');
      preview.append(document.createElement('strong'), document.createElement('span'));
      target.grid.append(preview);
    }
    preview.classList.toggle('invalid', !!target.error);
    preview.style.left = target.shelfId ? `${target.side / target.count * 100}%` : '0';
    preview.style.right = target.shelfId ? `${(target.count - target.side - 1) / target.count * 100}%` : '0';
    restoreNeighbors();
    const neighbors = target.error ? [] : target.positions.filter(position => position.id !== drag.item.id);
    neighbors.forEach(position => {
      const neighbor = drag.neighbors.find(other => other.id === position.id);
      if (!neighbor) return;
      neighbor.element.style.transform = `translateY(${(neighbor.start - position.start) * target.step}px)`;
      neighbor.element.classList.add('drag-displaced');
      neighbor.element.dataset.previewStart = position.start;
    });
    const range = target.height > 1 ? `U${target.start}–U${target.start + target.height - 1}` : `U${target.start}`;
    const label = target.error || (target.shelfId ? `В ряд · место №${target.side + 1}` : `${range} · ${neighbors.length ? 'Отпустите для перестановки' : `Отпустите, чтобы ${drag.item.id ? 'переместить' : 'установить'}`}`);
    preview.children[0].textContent = target.error ? 'Нельзя установить' : drag.item.name;
    preview.children[1].textContent = label;
    // Clip the highlight to the rack, while retaining an invalid out-of-bounds position.
    const visibleRow = Math.max(0, target.topRow);
    const visibleRows = Math.min(getRack().units, target.topRow + target.height) - visibleRow;
    preview.style.top = `${visibleRow * target.step}px`;
    preview.style.height = `${visibleRows * target.step}px`;
    preview.title = label;
    instruction.textContent = target.error || (target.shelfId ? `${drag.item.name} → место №${target.side + 1}` : `${drag.item.name} → ${range}${neighbors.length ? ` · Соседних устройств переместится: ${neighbors.length}` : ' · Отпустите кнопку мыши'}`);
    if (announced !== label) { feedback.textContent = label; announced = label; }
  }

  document.addEventListener('dragstart', event => {
    const source = event.target.closest('[data-add], [data-equipment]');
    if (!source || !event.dataTransfer || document.querySelector('dialog[open]')) return;
    const r = getRack();
    const existing = source.dataset.equipment ? r.items.find(i => i.id === source.dataset.equipment) : null;
    const template = !existing && catalog.find(c => c.id === source.dataset.add);
    if (!existing && !template) return;
    const item = existing || { kind: template.id, name: template.name, height: template.height };
    const step = document.querySelector('.equipment-grid').getBoundingClientRect().height / r.units;
    const grabOffset = existing ? Math.min(item.height - 1, Math.max(0, Math.floor((event.clientY - source.getBoundingClientRect().top) / step))) : 0;
    const neighbors = [...document.querySelectorAll('[data-equipment]')].filter(element => element !== source).map(element => {
      const neighbor = r.items.find(other => other.id === element.dataset.equipment);
      return { element, id: neighbor.id, start: neighbor.start, transform: element.style.transform };
    });
    drag = { source, item: { ...item }, rackId: r.id, snapshot: structuredClone(r), grabOffset, neighbors };
    originalInstruction = instruction.innerHTML;
    event.dataTransfer.effectAllowed = existing ? 'move' : 'copy';
    // Payloads from outside this document are never trusted as rack equipment.
    event.dataTransfer.setData('application/x-rack-studio', item.kind);
    event.dataTransfer.setData('text/plain', item.name);
    instruction.textContent = 'Выберите место · Соседние устройства поменяются местами';
    source.dataset.dragOrigin = 'true';
    document.body.classList.add('rack-dragging');
    requestAnimationFrame(() => { if (drag?.source === source) source.classList.add(existing ? 'drag-rack-source' : 'drag-source'); });
  });
  document.addEventListener('dragover', event => {
    if (!drag) return;
    const target = targetAt(event);
    if (!target) { hidePreview(); instruction.textContent = 'Выберите место · Соседние устройства поменяются местами'; return; }
    // Accept the drop even when invalid so we can explain the rejection without changing data.
    event.preventDefault();
    event.dataTransfer.dropEffect = target.error ? 'none' : (drag.item.id ? 'move' : 'copy');
    showPreview(target);
  });
  document.addEventListener('drop', event => {
    if (!drag) return;
    const target = targetAt(event), current = drag;
    event.preventDefault();
    reset();
    if (!target) return;
    if (target.error) { onError(target.error); return; }
    if (target.shelfId) { onShelfPlace({ kind: current.item.kind, shelfId: target.shelfId, side: target.side, rackId: current.rackId }); return; }
    onPlace({ item: current.item, start: target.start, rackId: current.rackId });
  });
  document.addEventListener('dragend', reset);
  document.addEventListener('dragleave', event => { if (drag && !event.relatedTarget) hidePreview(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') reset(); });
  // A completed drag must not also trigger the source button's click action.
  document.addEventListener('click', event => {
    if (Date.now() < suppressClickUntil && event.target.closest('[data-add], [data-equipment], [data-unit]')) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
}
