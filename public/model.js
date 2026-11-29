export const catalog = [
  { id: 'nvr', name: 'Видеорегистратор', category: 'Видеонаблюдение', height: 2, color: 'orange', icon: 'video' },
  { id: 'switch', name: 'Коммутатор', category: 'Сеть', height: 1, color: 'blue', icon: 'network' },
  { id: 'patch', name: 'Патч-панель', category: 'Сеть', height: 1, color: 'purple', icon: 'patch' },
  { id: 'router', name: 'Маршрутизатор', category: 'Сеть', height: 1, color: 'blue', icon: 'router' },
  { id: 'organizer', name: 'Кабельный организатор', category: 'Аксессуары', height: 1, color: 'gray', icon: 'cable' },
  { id: 'device-row', name: 'Устройства в ряду', category: 'Другое', height: 1, color: 'orange', icon: 'network' },
  { id: 'ups', name: 'ИБП', category: 'Питание', height: 2, color: 'green', icon: 'power' },
  { id: 'pdu', name: 'Блок розеток', category: 'Питание', height: 1, color: 'green', icon: 'plug' },
  { id: 'blank', name: 'Заглушка', category: 'Аксессуары', height: 1, color: 'gray', icon: 'panel' },
  { id: 'custom', name: 'Своё оборудование', category: 'Другое', height: 1, color: 'purple', icon: 'box' },
];
export const typeNames = { floor: 'Напольный шкаф', wall: 'Настенный шкаф', open: 'Открытая стойка' };
export const heights = [4, 6, 9, 12, 15, 18, 22, 24, 27, 32, 36, 42, 45, 48];
export const compactKinds = catalog.filter(item => item.id !== 'device-row').map(item => item.id);
export function shelfDevices(item) { return ['device-row', 'dual-shelf'].includes(item.kind) ? (item.devices ?? [null, null]) : []; }
export function placementError(rack, item, excludeId) {
  if (!Number.isInteger(item.start) || !Number.isInteger(item.height) || item.height < 1 || item.start < 1 || item.start + item.height - 1 > rack.units) return 'Устройство должно целиком помещаться в стойку. Проверьте высоту и нижний юнит.';
  const end = item.start + item.height - 1;
  const conflict = rack.items.find(other => other.id !== excludeId && item.start <= other.start + other.height - 1 && end >= other.start);
  return conflict ? `Место занято: «${conflict.name}». Выберите свободные юниты.` : '';
}
export function firstFree(rack, height) {
  for (let start = rack.units - height + 1; start >= 1; start--) if (!placementError(rack, { start, height })) return start;
  return null;
}
// The pointer row is counted from the top; stored positions remain bottom-up.
// Retain the grabbed row inside a multi-unit device so it does not jump on pickup.
export function dragPlacement(rack, item, pointerRow, grabOffset = 0) {
  const topRow = pointerRow - grabOffset;
  const start = rack.units - topRow - item.height + 1;
  const validPointer = Number.isInteger(pointerRow) && pointerRow >= 0 && pointerRow < rack.units;
  const validOffset = Number.isInteger(grabOffset) && grabOffset >= 0 && grabOffset < item.height;
  const error = !validPointer || !validOffset ? 'Перенесите устройство на юниты стойки.' : placementError(rack, { start, height: item.height }, item.id);
  return { topRow, start, height: item.height, error };
}
/** A reversible move plan, always calculated from the original layout. */
export function planEquipmentMove(rack, item, requestedStart) {
  const original = item.id && rack.items.find(other => other.id === item.id);
  if (!original) return { start: requestedStart, positions: [], error: placementError(rack, { ...item, start: requestedStart }) };
  const boundsError = placementError({ ...rack, items: [] }, { ...original, start: requestedStart });
  if (boundsError) return { start: requestedStart, positions: [], error: boundsError };
  const intersects = (other, start) => other.start < start + original.height && other.start + other.height > start;

  function at(start) {
    if (start < 1 || start + original.height - 1 > rack.units) return null;
    const displaced = rack.items.filter(other => other.id !== original.id && intersects(other, start));
    const movingIds = new Set([original.id, ...displaced.map(other => other.id)]);
    const occupied = Array(rack.units + 1).fill(false);
    const occupy = (position, height) => { for (let u = position; u < position + height; u++) occupied[u] = true; };
    rack.items.filter(other => !movingIds.has(other.id)).forEach(other => occupy(other.start, other.height));
    occupy(start, original.height);
    const gaps = [];
    for (let u = 1; u <= rack.units;) {
      if (occupied[u]) { u++; continue; }
      const first = u;
      while (u <= rack.units && !occupied[u]) u++;
      gaps.push({ start: first, height: u - first });
    }
    const blockers = [...displaced].sort((a, b) => b.height - a.height || a.start - b.start);
    const failed = new Set();
    // Pack whole devices into contiguous gaps. Trying gap capacities, rather than
    // every unit permutation, also handles different heights without splitting devices.
    function pack(index, available) {
      if (index === blockers.length) return [];
      const key = `${index}:${available.map(gap => gap.height).sort((a, b) => a - b).join(',')}`;
      if (failed.has(key)) return null;
      const blocker = blockers[index];
      const options = available.flatMap((gap, gapIndex) => {
        if (gap.height < blocker.height) return [];
        const low = gap.start, high = gap.start + gap.height - blocker.height;
        const position = Math.abs(low - original.start) <= Math.abs(high - original.start) ? low : high;
        const inSource = position >= original.start && position + blocker.height <= original.start + original.height;
        return [{ gapIndex, position, score: (inSource ? 0 : rack.units * 2) + Math.abs(position - original.start) }];
      }).sort((a, b) => a.score - b.score || a.position - b.position);
      for (const option of options) {
        const next = available.map(gap => ({ ...gap })), gap = next[option.gapIndex];
        if (option.position === gap.start) gap.start += blocker.height;
        gap.height -= blocker.height;
        const rest = pack(index + 1, next.filter(gap => gap.height));
        if (rest) return [{ id: blocker.id, start: option.position }, ...rest];
      }
      failed.add(key); return null;
    }
    const neighbors = pack(0, gaps);
    return neighbors ? { start, positions: [{ id: original.id, start }, ...neighbors], error: '' } : null;
  }
  const exact = at(requestedStart);
  if (exact) return exact;
  // A small device cannot cut a taller one in half. Snap to its nearest edge
  // when that permits a complete exchange, including in a completely full rack.
  const candidates = [...new Set(rack.items.filter(other => other.id !== original.id && intersects(other, requestedStart))
    .flatMap(other => [other.start, other.start + other.height - original.height]))]
    .filter(start => start !== requestedStart && start !== original.start)
    .sort((a, b) => Math.abs(a - requestedStart) - Math.abs(b - requestedStart) || a - b);
  for (const start of candidates) { const snapped = at(start); if (snapped) return snapped; }
  // If separated gaps cannot fit a taller neighbor, rotate the bounded group
  // between source and destination. No whole-rack packing or split devices.
  let low = Math.min(original.start, requestedStart);
  let high = Math.max(original.start + original.height - 1, requestedStart + original.height - 1);
  let affected;
  for (;;) {
    affected = rack.items.filter(other => other.start <= high && other.start + other.height - 1 >= low);
    const nextLow = Math.min(low, ...affected.map(other => other.start));
    const nextHigh = Math.max(high, ...affected.map(other => other.start + other.height - 1));
    if (nextLow === low && nextHigh === high) break;
    low = nextLow; high = nextHigh;
  }
  const others = affected.filter(other => other.id !== original.id).sort((a, b) => a.start - b.start);
  const targets = others.filter(other => intersects(other, requestedStart));
  const downward = requestedStart < original.start;
  const anchor = downward ? targets[0] : targets.at(-1);
  const insertAt = others.indexOf(anchor) + (downward ? 0 : 1);
  const reordered = [...others]; reordered.splice(insertAt, 0, original);
  let cursor = low;
  const positions = reordered.map(other => { const position = { id: other.id, start: cursor }; cursor += other.height; return position; });
  return { start: positions.find(position => position.id === original.id).start,
    positions: positions.filter(position => position.id === original.id || position.start !== rack.items.find(other => other.id === position.id).start), error: '' };
}
export function usedUnits(rack) { return rack.items.reduce((sum, item) => sum + item.height, 0); }
export function demoRack() {
  return { id: 'demo-rack', name: 'Основная стойка', site: 'Офис · пример', location: 'Серверная · 1 этаж', type: 'floor', units: 18, width: 600, depth: 800, demo: true, items: [
    { id: 'demo-nvr', kind: 'nvr', name: 'Видеорегистратор', model: 'Hikvision DS-7616NI-K2', start: 17, height: 2, notes: 'Демонстрационное оборудование. Замените своей моделью.' },
    { id: 'demo-patch', kind: 'patch', name: 'Патч-панель', model: '24 порта · Cat.6', start: 16, height: 1, notes: '' },
    { id: 'demo-switch', kind: 'switch', name: 'PoE-коммутатор', model: 'TP-Link TL-SG2428P', start: 15, height: 1, notes: '' },
    { id: 'demo-cable', kind: 'organizer', name: 'Кабельный организатор', model: 'Горизонтальный · 1U', start: 14, height: 1, notes: '' },
    { id: 'demo-ups', kind: 'ups', name: 'Источник бесперебойного питания', model: 'APC Smart-UPS 1500', start: 1, height: 2, notes: '' },
  ] };
}
export function validateImport(data) {
  if (!data || data.version !== 1 || !Array.isArray(data.racks) || !data.racks.length || data.racks.length > 100) throw new Error('Не удалось прочитать схему. Выберите JSON, выгруженный из Rack Studio (до 100 стоек).');
  const ids = new Set();
  const boundedText = (value, max, required = false) => typeof value === 'string' && value.length <= max && (!required || value.trim().length > 0);
  for (const rack of data.racks) {
    if (!rack || !boundedText(rack.id, 100, true) || ids.has(rack.id) || !boundedText(rack.name, 80, true) || !boundedText(rack.site, 100, true) || !boundedText(rack.location, 120) || !heights.includes(rack.units) || !Object.hasOwn(typeNames, rack.type) || ![600, 800].includes(rack.width) || ![450, 600, 800, 1000, 1200].includes(rack.depth) || !Array.isArray(rack.items) || rack.items.length > rack.units) throw new Error('В файле есть некорректные параметры стойки.');
    ids.add(rack.id);
    const itemIds = new Set();
    for (const item of rack.items) {
      if (!item || !boundedText(item.id, 100, true) || itemIds.has(item.id) || !boundedText(item.name, 100, true) || !boundedText(item.model, 120) || !boundedText(item.notes, 1000) || !(catalog.some(c => c.id === item.kind) || ['dual-shelf','shelf'].includes(item.kind)) || placementError({ ...rack, items: rack.items.filter(i => i !== item) }, item)) throw new Error('В файле есть пересечения или некорректное оборудование.');
      const row = ['device-row', 'dual-shelf'].includes(item.kind);
      if ((item.kind === 'device-row' && item.devices === undefined) || (item.devices !== undefined && (!row || !Array.isArray(item.devices) || item.devices.length < 2 || item.devices.length > (item.kind === 'dual-shelf' ? 2 : 5) || item.devices.some(device => device !== null && (!device || !compactKinds.includes(device.kind) || !boundedText(device.name, 100, true) || !boundedText(device.model, 120) || (device.notes !== undefined && !boundedText(device.notes, 1000))))))) throw new Error('Некорректный ряд устройств. Допустимо от 2 до 5 мест.');
      itemIds.add(item.id);
    }
  }
  // Keep only the documented data, never arbitrary imported properties.
  return data.racks.map(r => ({ id: r.id, name: r.name.trim(), site: r.site.trim(), location: r.location, type: r.type, units: r.units, width: r.width, depth: r.depth, demo: r.demo === true, items: r.items.map(i => ({ id: i.id, kind: i.kind === 'dual-shelf' ? 'device-row' : i.kind === 'shelf' ? 'custom' : i.kind, name: i.kind === 'dual-shelf' && ['Полка на 2 устройства','Полка с компактными устройствами'].includes(i.name) ? 'Устройства в ряду' : i.name.trim(), model: i.model, notes: i.notes, start: i.start, height: i.height, ...(['device-row','dual-shelf'].includes(i.kind) ? { devices: shelfDevices(i).map(device => device ? { kind: device.kind, name: device.name.trim(), model: device.model, ...(device.notes !== undefined ? { notes: device.notes } : {}) } : null) } : {}) })) }));
}
