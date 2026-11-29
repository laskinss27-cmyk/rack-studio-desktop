import test from 'node:test';
import assert from 'node:assert/strict';
import { placementError, firstFree, usedUnits, demoRack, validateImport, dragPlacement, planEquipmentMove } from '../public/model.js';
test('multi-unit placement respects rack edges and occupied intervals', () => {
  const rack = { units: 12, items: [{ id: 'nvr', name: 'Регистратор', start: 11, height: 2 }] };
  assert.equal(placementError(rack, { start: 9, height: 2 }), '');
  assert.match(placementError(rack, { start: 10, height: 2 }), /Место занято/);
  assert.match(placementError(rack, { start: 12, height: 2 }), /целиком/);
  assert.match(placementError(rack, { start: 0, height: 1 }), /целиком/);
  assert.match(placementError(rack, { start: 1.5, height: 1 }), /целиком/);
  assert.equal(placementError(rack, { start: 11, height: 2 }, 'nvr'), '');
  assert.equal(firstFree(rack, 2), 9);
  assert.equal(firstFree(rack, 12), null);
});
test('first free position finds a contiguous interval in a fragmented rack', () => {
  const rack = { units: 6, items: [{ id: 'a', name: 'A', start: 6, height: 1 }, { id: 'b', name: 'B', start: 3, height: 2 }, { id: 'c', name: 'C', start: 1, height: 1 }] };
  assert.equal(firstFree(rack, 1), 5);
  assert.equal(firstFree(rack, 2), null);
  assert.equal(usedUnits(rack), 4);
});
test('export data round-trips without losing equipment, models or notes', () => {
  const rack = demoRack(); rack.items[0].notes = 'Камеры: вход и склад';
  const imported = validateImport(JSON.parse(JSON.stringify({ version: 1, racks: [rack] })));
  assert.deepEqual(imported, [rack]);
  assert.equal(usedUnits(imported[0]), 7);
});
test('invalid imports reject overlapping equipment and malformed racks', () => {
  const rack = demoRack();
  rack.items[1].start = 17;
  assert.throws(() => validateImport({ version: 1, racks: [rack] }), /пересечения/);
  assert.throws(() => validateImport({ version: 2, racks: [demoRack()] }), /прочитать/);
  const invalid = demoRack(); invalid.units = 999;
  assert.throws(() => validateImport({ version: 1, racks: [invalid] }), /параметры/);
  const prototypeType = demoRack(); prototypeType.type = 'constructor';
  assert.throws(() => validateImport({ version: 1, racks: [prototypeType] }), /параметры/);
});
test('dragging a catalog device anchors its top to the hovered row', () => {
  const rack = { units: 20, items: [] };
  assert.deepEqual(dragPlacement(rack, { height: 2 }, 0), { topRow: 0, start: 19, height: 2, error: '' });
  assert.equal(dragPlacement(rack, { height: 1 }, 19).start, 1);
  assert.equal(dragPlacement(rack, { height: 2 }, 18).start, 1);
  assert.match(dragPlacement(rack, { height: 2 }, 19).error, /целиком/);
});
test('moving a multi-unit device keeps the grabbed row and allows self-overlap', () => {
  const item = { id: 'nvr', name: 'Регистратор', height: 3, start: 10 };
  const rack = { units: 20, items: [item, { id: 'other', name: 'Коммутатор', start: 15, height: 1 }] };
  const unchanged = dragPlacement(rack, item, 10, 2);
  assert.equal(unchanged.start, 10);
  assert.equal(unchanged.error, '');
  const shifted = dragPlacement(rack, item, 9, 2);
  assert.equal(shifted.start, 11);
  assert.equal(shifted.error, '');
  assert.match(dragPlacement(rack, item, 7, 2).error, /Место занято/);
  assert.match(dragPlacement(rack, item, 0, 2).error, /целиком/);
  assert.match(dragPlacement(rack, item, 20, 2).error, /юниты/);
  assert.equal(item.start, 10, 'preview never mutates the original position');
});
function applyPlan(rack, plan) {
  assert.equal(plan.error, '');
  const moved = { ...rack, items: rack.items.map(item => ({ ...item, start: plan.positions.find(p => p.id === item.id)?.start ?? item.start })) };
  for (const item of moved.items) assert.equal(placementError(moved, item, item.id), '');
  assert.equal(usedUnits(moved), usedUnits(rack));
  return Object.fromEntries(moved.items.map(item => [item.id, item.start]));
}
test('a completely full rack permits exchanging two one-unit devices', () => {
  const rack = { units: 4, items: [1, 2, 3, 4].map(start => ({ id: `u${start}`, name: `U${start}`, start, height: 1 })) };
  const original = structuredClone(rack);
  const first = planEquipmentMove(rack, rack.items[3], 3);
  assert.deepEqual(applyPlan(rack, first), { u1: 1, u2: 2, u3: 4, u4: 3 });
  const further = planEquipmentMove(rack, rack.items[3], 2);
  assert.deepEqual(applyPlan(rack, further), { u1: 1, u2: 4, u3: 3, u4: 2 });
  assert.deepEqual(rack, original, 'hovering never changes the snapshot or retains an earlier swap');
});
test('neighbors return home when the dragged device reaches an empty unit', () => {
  const rack = { units: 6, items: [{ id: 'switch', name: 'Коммутатор', start: 6, height: 1 }, { id: 'cable', name: 'Организатор', start: 5, height: 1 }] };
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, rack.items[0], 5)), { switch: 5, cable: 6 });
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, rack.items[0], 4)), { switch: 4, cable: 5 });
});
test('two-unit devices exchange with two whole one-unit devices in a full rack', () => {
  const rack = { units: 6, items: [{ id: 'nvr', name: 'Регистратор', start: 5, height: 2 }, ...[1, 2, 3, 4].map(start => ({ id: `u${start}`, name: `U${start}`, start, height: 1 }))] };
  const positions = applyPlan(rack, planEquipmentMove(rack, rack.items[0], 3));
  assert.deepEqual(positions, { nvr: 3, u1: 1, u2: 2, u3: 5, u4: 6 });
});
test('a one-unit device snaps to the edge when exchanging with a taller device', () => {
  const rack = { units: 6, items: [{ id: 'switch', name: 'Коммутатор', start: 6, height: 1 }, { id: 'nvr', name: 'Регистратор', start: 4, height: 2 }, ...[1, 2, 3].map(start => ({ id: `u${start}`, name: `U${start}`, start, height: 1 }))] };
  const plan = planEquipmentMove(rack, rack.items[0], 5);
  assert.equal(plan.start, 4);
  assert.deepEqual(applyPlan(rack, plan), { switch: 4, nvr: 5, u1: 1, u2: 2, u3: 3 });
});
test('move planning preserves boundaries and cannot add equipment to a full rack', () => {
  const rack = { units: 4, items: [{ id: 'a', name: 'A', start: 3, height: 2 }, { id: 'b', name: 'B', start: 1, height: 2 }] };
  assert.match(planEquipmentMove(rack, rack.items[0], 4).error, /целиком/);
  assert.match(planEquipmentMove(rack, { name: 'Новое', height: 1 }, 1).error, /Место занято/);
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, rack.items[0], 1)), { a: 1, b: 3 });
});
test('separated gaps in a full mixed-height rack cause a bounded group shift', () => {
  const rack = { units: 8, items: [{ id: 'switch', name: 'Коммутатор', start: 8, height: 1 }, { id: 'server', name: 'Сервер', start: 3, height: 3 }, ...[1, 2, 6, 7].map(start => ({ id: `u${start}`, name: `U${start}`, start, height: 1 }))] };
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, rack.items[0], 4)), { switch: 3, server: 4, u1: 1, u2: 2, u6: 7, u7: 8 });
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, rack.items[0], 2)), { switch: 2, server: 3, u1: 1, u2: 8, u6: 6, u7: 7 });
});
test('every in-bounds drag in full six-unit mixed-height layouts preserves all devices', () => {
  function check(heights, remaining) {
    if (remaining) { for (let height = 1; height <= Math.min(3, remaining); height++) check([...heights, height], remaining - height); return; }
    let start = 1;
    const rack = { units: 6, items: heights.map((height, i) => { const item = { id: String(i), name: String(i), height, start }; start += height; return item; }) };
    const snapshot = structuredClone(rack);
    for (const item of rack.items) for (let target = 1; target <= 7 - item.height; target++) applyPlan(rack, planEquipmentMove(rack, item, target));
    assert.deepEqual(rack, snapshot);
  }
  check([], 6);
});
function pairedShelf() {
  return { id: 'paired', kind: 'device-row', name: 'Устройства в ряду', model: '', start: 12, height: 2, notes: '', devices: [
    { kind: 'nvr', name: 'Регистратор камер', model: 'Модель регистратора' },
    { kind: 'switch', name: 'Коммутатор PoE', model: 'Модель коммутатора' },
  ] };
}
test('both shelf devices round-trip in backup files without sharing input objects', () => {
  const rack = demoRack(); rack.items.push(pairedShelf());
  const imported = validateImport(JSON.parse(JSON.stringify({ version: 1, racks: [rack] })));
  assert.deepEqual(imported, [rack]);
  imported[0].items.at(-1).devices[0].model = 'Изменённая модель';
  assert.equal(rack.items.at(-1).devices[0].model, 'Модель регистратора');
});
test('empty and partially filled shelf slots are valid and old backups still load', () => {
  const rack = demoRack(), shelf = pairedShelf(); shelf.devices = [null, shelf.devices[1]]; rack.items.push(shelf);
  assert.deepEqual(validateImport({ version: 1, racks: [rack] })[0].items.at(-1).devices, shelf.devices);
  shelf.kind = 'dual-shelf'; delete shelf.devices;
  assert.deepEqual(validateImport({ version: 1, racks: [rack] })[0].items.at(-1).devices, [null, null]);
  assert.deepEqual(validateImport({ version: 1, racks: [demoRack()] }), [demoRack()]);
});
test('shelf devices do not consume extra U and travel with the shelf when exchanged', () => {
  const shelf = { ...pairedShelf(), start: 3 };
  const rack = { ...demoRack(), units: 4, items: [shelf, { id: 'a', name: 'A', start: 1, height: 1 }, { id: 'b', name: 'B', start: 2, height: 1 }] };
  const snapshot = structuredClone(shelf.devices);
  assert.equal(usedUnits(rack), 4);
  assert.deepEqual(applyPlan(rack, planEquipmentMove(rack, shelf, 1)), { paired: 1, a: 3, b: 4 });
  assert.deepEqual(shelf.devices, snapshot);
});
test('import rejects extra shelf slots, nested shelves and malformed device fields', () => {
  for (const devices of [[null], Array(6).fill(null), [{ kind: 'dual-shelf', name: 'Полка', model: '' }, null], [{ kind: 'nvr', name: ' ', model: '' }, null], [{ kind: 'nvr', name: 'Регистратор', model: 'x'.repeat(121) }, null]]) {
    const rack = demoRack(); rack.items.push({ ...pairedShelf(), devices });
    assert.throws(() => validateImport({ version: 1, racks: [rack] }), /ряд устройств/);
  }
  const rack = demoRack(); rack.items[0].devices = [null, null];
  assert.throws(() => validateImport({ version: 1, racks: [rack] }), /ряд устройств/);
});

test('rows of two to five devices round-trip, occupy one U and preserve models on exchange', () => {
  for (let count = 2; count <= 5; count++) {
    const item = { ...pairedShelf(), start: 4, height: 1, devices: Array.from({length:count}, (_,i) => ({ kind:i % 2 ? 'switch' : 'nvr', name:`Device ${i+1}`, model:`Model ${i+1}` })) };
    const rack = { ...demoRack(), units:4, items:[item, ...[1,2,3].map(start => ({ id:`item-${start}`, kind:'switch', name:'Switch', model:'', notes:'', height:1, start }))] };
    const restored = validateImport(JSON.parse(JSON.stringify({ version:1, racks:[rack] })))[0];
    assert.deepEqual(restored, rack);
    assert.equal(usedUnits(restored), 4);
    applyPlan(restored, planEquipmentMove(restored, restored.items[0], 1));
    assert.deepEqual(restored.items[0].devices, item.devices);
  }
});
test('legacy shelves migrate without losing child models or custom names', () => {
  const rack = demoRack(), pair = { ...pairedShelf(), kind:'dual-shelf', name:'Полка на 2 устройства' };
  rack.items.push(pair, { id:'old-shelf', kind:'shelf', name:'Моя старая запись', model:'Модель', notes:'Заметка', start:5, height:1 });
  const items = validateImport({version:1,racks:[rack]})[0].items;
  assert.equal(items.at(-2).kind,'device-row');
  assert.equal(items.at(-2).name,'Устройства в ряду');
  assert.deepEqual(items.at(-2).devices,pair.devices);
  assert.equal(items.at(-1).kind,'custom');
  assert.equal(items.at(-1).name,'Моя старая запись');
  assert.equal(items.at(-1).model,'Модель');
});
test('new row imports require two to five slots and cannot nest rows', () => {
  for (const devices of [undefined,[],[null],Array(6).fill(null),[{kind:'device-row',name:'Nested',model:''},null]]) {
    const rack=demoRack(); rack.items.push({...pairedShelf(), devices});
    assert.throws(()=>validateImport({version:1,racks:[rack]}), /ряд устройств/);
  }
});

test('individual notes for all five devices survive JSON backup and group moves', () => {
  const devices = Array.from({length:5}, (_,i) => ({kind:'switch', name:`Device ${i+1}`, model:`Model ${i+1}`, notes:`Заметка ${i+1}\nПорт <${i+1}> & кабель` }));
  const row = {...pairedShelf(), height:1, start:4, notes:'Общая заметка', devices};
  const rack = {...demoRack(),units:4,items:[row,...[1,2,3].map(start=>({id:`u${start}`,kind:'switch',name:'Switch',model:'',notes:'',height:1,start}))]};
  const restored = validateImport(JSON.parse(JSON.stringify({version:1,racks:[rack]})))[0];
  assert.deepEqual(restored,rack);
  const plan=planEquipmentMove(restored,restored.items[0],1);
  const moved={...restored,items:restored.items.map(item=>({...item,start:plan.positions.find(p=>p.id===item.id)?.start??item.start}))};
  assert.deepEqual(validateImport({version:1,racks:[moved]})[0].items[0].devices,devices);
  assert.equal(moved.items[0].notes,'Общая заметка');
});
test('individual notes are optional for old backups and limited to 1000 characters', () => {
  const rack=demoRack(), row=pairedShelf();rack.items.push(row);
  assert.equal(validateImport({version:1,racks:[rack]})[0].items.at(-1).devices[0].notes,undefined);
  row.devices[0].notes='x'.repeat(1000);
  assert.equal(validateImport({version:1,racks:[rack]})[0].items.at(-1).devices[0].notes.length,1000);
  for(const invalid of ['x'.repeat(1001),null,123,{text:'Invalid'}]) {
    row.devices[0].notes=invalid;
    assert.throws(()=>validateImport({version:1,racks:[rack]}),/ряд устройств/);
  }
});
