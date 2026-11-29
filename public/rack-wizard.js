import { heights, typeNames } from './model.js';

const types = [
  { value: 'wall', title: 'Настенный шкаф', hint: 'Крепится к стене', tag: 'ДЛЯ КОМПАКТНЫХ УЗЛОВ' },
  { value: 'floor', title: 'Напольный шкаф', hint: 'Закрытый корпус на полу', tag: 'ДЛЯ СЕРВЕРНЫХ И ОБЪЕКТОВ' },
  { value: 'open', title: 'Открытая стойка', hint: 'Свободный доступ к оборудованию', tag: 'ДЛЯ ТЕХНИЧЕСКИХ ПОМЕЩЕНИЙ' },
];
const steps = ['Конструкция', 'Высота', 'Ширина', 'Глубина', 'Объект'];
const copy = [
  ['Начнём с конструкции', 'Выберите шкаф или стойку, с которой будете работать.'],
  ['Сколько юнитов в стойке?', 'Высота определяет, сколько места будет для оборудования.'],
  ['Выберите ширину корпуса', 'Монтажное пространство внутри — стандартные 19 дюймов.'],
  ['Какая нужна глубина?', 'Укажите внешнюю глубину шкафа. Учитывайте оборудование и место для кабелей.'],
  ['Где будет эта стойка?', 'Дайте ей имя, чтобы легко найти схему на нужном объекте.'],
];

// Code-native illustrations share the graphite metal, rails and orange detail
// of the main rack. Outer width changes independently of the 19-inch rails.
export function rackIllustration({ type = 'floor', units = 24, width = 600, depth = 800 }, id = 'rack', dimensions = false) {
  const bodyWidth = width === 800 ? 132 : 108;
  const bodyHeight = type === 'wall' ? Math.min(174, 60 + units * 3) : Math.min(194, 100 + units * 2);
  const x = 126 - bodyWidth / 2, y = 222 - bodyHeight;
  const dx = Math.round(18 + (depth - 450) / 750 * 21), dy = -13;
  const railX = 126 - 42, railWidth = 84;
  const count = Math.max(5, Math.min(18, Math.round(units / 2)));
  const holes = Array.from({ length: count }, (_, i) => {
    const cy = y + 24 + i * (bodyHeight - 42) / Math.max(1, count - 1);
    return `<rect x="${railX + 2}" y="${cy}" width="2.8" height="3" rx=".4"/><rect x="${railX + railWidth - 5}" y="${cy}" width="2.8" height="3" rx=".4"/>`;
  }).join('');
  const closed = type !== 'open';
  return `<svg viewBox="0 0 280 270" class="rack-illustration" aria-hidden="true" focusable="false"><defs><linearGradient id="${id}-front" x2="1" y2=".3"><stop stop-color="#505761"/><stop offset=".48" stop-color="#303640"/><stop offset="1" stop-color="#414853"/></linearGradient><linearGradient id="${id}-side"><stop stop-color="#303640"/><stop offset="1" stop-color="#1d232c"/></linearGradient><linearGradient id="${id}-glass" x2="1" y2="1"><stop stop-color="#8196ab" stop-opacity=".14"/><stop offset="1" stop-color="#111923" stop-opacity=".65"/></linearGradient><pattern id="${id}-mesh" width="4" height="4" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".55" fill="#97a2b0" opacity=".35"/></pattern></defs><ellipse cx="137" cy="237" rx="${bodyWidth * .62}" ry="9" fill="#1d2b40" opacity=".09"/>${type === 'wall' ? `<path d="M${x - 18} ${y - 20}h${bodyWidth + dx + 35}v${bodyHeight + 33}H${x - 18}Z" fill="#e5e9ee"/><path d="M${x - 13} ${y - 15}v${bodyHeight + 22}" stroke="#c8d0da" stroke-width="2"/><path d="M${x - 17} ${y + 12}h26m-26 ${bodyHeight - 28}h26" stroke="#8e99a8" stroke-width="5"/>` : ''}${closed ? `<path d="M${x + bodyWidth} ${y}l${dx} ${dy}v${bodyHeight}l-${dx} ${-dy}Z" fill="url(#${id}-side)" stroke="#232a34"/><path d="M${x} ${y}l${dx} ${dy}h${bodyWidth}l-${dx} ${-dy}Z" fill="#626b78" stroke="#303843"/><path d="M${x + bodyWidth + dx * .6} ${y + 20}v${bodyHeight - 40}" stroke="#111720" stroke-width="2" opacity=".7"/>` : `<path d="M${x + dx} ${y + dy}h${bodyWidth}v${bodyHeight}H${x + dx}Z" fill="none" stroke="#687280" stroke-width="6"/><path d="M${x} ${y}l${dx} ${dy}m-${dx} ${bodyHeight - dy}l${dx} ${dy}m${bodyWidth - dx} ${-bodyHeight - dy}l${dx} ${dy}m-${dx} ${bodyHeight - dy}l${dx} ${dy}" stroke="#7a8491" stroke-width="5"/>`}<rect x="${x}" y="${y}" width="${bodyWidth}" height="${bodyHeight}" rx="2.5" fill="${closed ? `url(#${id}-front)` : 'none'}" stroke="#272e39" stroke-width="${closed ? 1 : 6}"/><rect x="${railX}" y="${y + 17}" width="${railWidth}" height="${bodyHeight - 31}" fill="#151c25"/><path d="M${railX + 4} ${y + 17}v${bodyHeight - 31}m${railWidth - 8} -${bodyHeight - 31}v${bodyHeight - 31}" stroke="#626d7c" stroke-width="5"/><g fill="#111923">${holes}</g><path d="M${railX + 10} ${y + bodyHeight * .4}h${railWidth - 20}m-${railWidth - 20} ${bodyHeight * .23}h${railWidth - 20}" stroke="#515d6d" stroke-width="1" opacity=".5"/>${closed ? `<rect x="${x + 7}" y="${y + 10}" width="${bodyWidth - 14}" height="${bodyHeight - 19}" rx="2" fill="url(#${id}-glass)" stroke="#778494" stroke-opacity=".5"/><rect x="${x + 9}" y="${y + 12}" width="${bodyWidth - 18}" height="${bodyHeight - 23}" fill="url(#${id}-mesh)"/><path d="M${x + bodyWidth - 15} ${y + bodyHeight * .5 - 7}v14" stroke="#a9b2bf" stroke-width="2.2" stroke-linecap="round"/><path d="M${x + 12} ${y + 13}h${bodyWidth * .25}l-${bodyWidth * .25} ${bodyHeight * .5}Z" fill="#d8e4ee" opacity=".045"/>` : ''}<rect x="${x + 12}" y="${y + 5}" width="13" height="2" rx="1" fill="#ef764b"/><path d="M${x + 14} ${222}v7h12v-7m${bodyWidth - 52} 0v7h12v-7" fill="#222a35" stroke="#222a35" stroke-width="2"/>${dimensions ? `<path d="M${x} 248h${bodyWidth}m-${bodyWidth} -4v8m${bodyWidth} -8v8" stroke="#adb7c5"/><rect x="${126 - 26}" y="241" width="52" height="14" fill="#f2f4f7"/><text x="126" y="251" text-anchor="middle" fill="#657388" font-family="Segoe UI,Arial,sans-serif" font-size="8">${width} мм</text><text x="${x - 11}" y="${y + bodyHeight / 2}" transform="rotate(-90 ${x - 11} ${y + bodyHeight / 2})" text-anchor="middle" fill="#657388" font-family="Segoe UI,Arial,sans-serif" font-size="8">${units}U</text>` : ''}</svg>`;
}

export function createRackWizard(dialog) {
  const form = dialog.querySelector('form');
  let state, step = 0, minUnits = 0, editing = false;
  form.noValidate = true;
  dialog.classList.add('rack-wizard');
  form.innerHTML = `<div class="wizard-header"><div><span class="eyebrow">RACK STUDIO <span>/</span> НОВАЯ КОНФИГУРАЦИЯ</span><h2 id="rack-dialog-title">Ваша стойка начинается здесь.</h2></div><button type="button" class="icon-button close-dialog" aria-label="Закрыть"></button></div>
    <nav class="wizard-steps" aria-label="Шаги выбора стойки">${steps.map((title, i) => `<button type="button" data-wizard-step="${i}"><span>${i + 1}</span><b>${title}</b></button>`).join('')}</nav>
    <div class="wizard-layout"><div class="wizard-main"><div class="wizard-section-heading"><span class="eyebrow" id="wizard-step-count"></span><h3 tabindex="-1" id="wizard-step-title"></h3><p id="wizard-step-description"></p></div>
    <fieldset class="wizard-panel" data-panel="0"><legend class="sr-only">Тип установки</legend><div class="rack-type-choices">${types.map(t => `<label class="wizard-option rack-type-option"><input type="radio" name="choice-type" value="${t.value}"><span class="choice-content"><span class="choice-check" aria-hidden="true">✓</span><span class="type-art">${rackIllustration({ type: t.value, units: t.value === 'wall' ? 12 : 32 }, 'type-' + t.value)}</span><span class="type-title">${t.title}</span><span class="type-description">${t.hint}</span><span class="type-tag">${t.tag}</span></span></label>`).join('')}</div><p class="wizard-hint">Все три варианта используют крепление оборудования 19″.</p></fieldset>
    <fieldset class="wizard-panel" data-panel="1" hidden><legend class="sr-only">Высота стойки</legend><div class="height-readout"><strong id="wizard-height-readout"></strong><span>монтажных юнитов</span><small>1U = 44,45 мм</small></div><div class="height-choices">${heights.map(h => `<label class="wizard-option height-option"><input type="radio" name="choice-units" value="${h}" aria-label="${h}U"><span class="choice-content"><span class="height-symbol" style="--mini-height:${12 + h * .55}px" aria-hidden="true"></span><strong>${h}<small>U</small></strong></span></label>`).join('')}</div><p class="wizard-hint" id="wizard-height-hint"></p></fieldset>
    <fieldset class="wizard-panel" data-panel="2" hidden><legend class="sr-only">Ширина корпуса</legend><div class="width-choices">${[600, 800].map(w => `<label class="wizard-option width-option"><input type="radio" name="choice-width" value="${w}" aria-label="${w} мм"><span class="choice-content"><span class="choice-check" aria-hidden="true">✓</span><span class="width-symbol" style="--body-width:${w === 800 ? 124 : 96}px" aria-hidden="true"><span class="width-rails">19″</span></span><strong>${w} <small>мм</small></strong><span>${w === 600 ? 'Компактный корпус' : 'Больше места по бокам'}</span></span></label>`).join('')}</div><div class="mounting-note"><span class="mounting-badge">19″</span><p><strong>Шире корпус — тот же монтажный ряд.</strong>800 мм даёт боковое пространство. Два устройства рядом требуют подходящих компактных моделей и полки или крепления; ширина шкафа сама по себе этого не обеспечивает.</p></div></fieldset>
    <fieldset class="wizard-panel" data-panel="3" hidden><legend class="sr-only">Глубина корпуса</legend><div class="depth-choices">${[450, 600, 800, 1000, 1200].map(d => `<label class="wizard-option depth-option"><input type="radio" name="choice-depth" value="${d}" aria-label="${d} мм"><span class="choice-content"><span class="depth-symbol" style="--depth-length:${24 + d / 24}px" aria-hidden="true"><i></i></span><strong>${d}</strong><small>мм</small></span></label>`).join('')}</div><div class="depth-explainer"><span class="depth-diagram" aria-hidden="true"><i></i><b></b><em>↔</em></span><div><strong>Оставьте пространство за устройством</strong><p>Учитывайте разъёмы, изгиб кабелей и фактическое положение направляющих. Здесь задаётся размер корпуса.</p></div></div></fieldset>
    <fieldset class="wizard-panel" data-panel="4" hidden><legend class="sr-only">Название и объект</legend><label>Название стойки<input name="name" required maxlength="80" placeholder="Например, стойка видеонаблюдения" autocomplete="off"></label><label>Объект<input name="site" required maxlength="100" placeholder="Например, офис на Лесной" autocomplete="off"></label><label>Расположение <span class="optional-label">необязательно</span><input name="location" maxlength="120" placeholder="Серверная, 2 этаж" autocomplete="off"></label></fieldset>
    </div><aside class="wizard-preview" aria-label="Предпросмотр выбранной стойки"><span class="eyebrow">ВАША КОНФИГУРАЦИЯ</span><div id="wizard-rack-preview"></div><span class="preview-type" id="wizard-preview-type"></span><strong class="preview-size" id="wizard-preview-size"></strong><dl class="preview-specs"><div><dt>Высота</dt><dd id="preview-units"></dd></div><div><dt>Ширина</dt><dd id="preview-width"></dd></div><div><dt>Глубина</dt><dd id="preview-depth"></dd></div></dl><span class="preview-standard"><i></i> Монтажный стандарт 19″</span></aside></div>
    <input type="hidden" name="type"><input type="hidden" name="units"><input type="hidden" name="width"><input type="hidden" name="depth">
    <div class="wizard-error-wrap"><p class="form-error" id="rack-error" role="alert"></p></div><div class="wizard-footer"><button type="button" class="text-button delete-button" id="delete-rack" hidden>Удалить стойку</button><button type="button" class="button" id="wizard-back">Назад</button><span class="wizard-footer-caption" id="wizard-footer-caption"></span><button type="button" class="button primary" id="wizard-next">Далее <span aria-hidden="true">→</span></button><button class="button primary" id="wizard-save" type="submit" hidden>Создать стойку <span aria-hidden="true">→</span></button></div>`;
  const q = selector => form.querySelector(selector);
  function updatePreview() {
    for (const key of ['type', 'units', 'width', 'depth']) form.elements[key].value = state[key];
    for (const input of form.querySelectorAll('input[name^="choice-"]')) input.checked = String(state[input.name.slice(7)]) === input.value;
    q('#wizard-rack-preview').innerHTML = rackIllustration(state, 'live-rack', true);
    q('#wizard-preview-type').textContent = typeNames[state.type];
    q('#wizard-preview-size').textContent = `${state.units}U`;
    q('#preview-units').textContent = `${state.units}U`;
    q('#preview-width').textContent = `${state.width} мм`;
    q('#preview-depth').textContent = `${state.depth} мм`;
    q('#wizard-height-readout').textContent = `${state.units}U`;
  }
  function showStep(index, focus = true) {
    step = index;
    form.querySelectorAll('[data-panel]').forEach(panel => panel.hidden = Number(panel.dataset.panel) !== step);
    form.querySelectorAll('[data-wizard-step]').forEach(button => {
      const current = Number(button.dataset.wizardStep);
      button.classList.toggle('completed', current < step);
      if (current === step) button.setAttribute('aria-current', 'step'); else button.removeAttribute('aria-current');
    });
    q('#wizard-step-count').textContent = `ШАГ ${step + 1} ИЗ ${steps.length}`;
    q('#wizard-step-title').textContent = copy[step][0]; q('#wizard-step-description').textContent = copy[step][1];
    q('#wizard-back').hidden = step === 0; q('#wizard-next').hidden = step === steps.length - 1; q('#wizard-save').hidden = step !== steps.length - 1;
    q('#wizard-footer-caption').textContent = step === 0 ? 'Конструкция → размеры → объект' : `${step + 1} / ${steps.length}`;
    q('#rack-error').textContent = '';
    if (focus) { q('#wizard-step-title').focus({ preventScroll: true }); q('.wizard-main').scrollTop = 0; }
  }
  form.addEventListener('change', event => {
    if (!event.target.name?.startsWith('choice-')) return;
    const key = event.target.name.slice(7);
    state[key] = key === 'type' ? event.target.value : Number(event.target.value);
    updatePreview();
  });
  form.addEventListener('click', event => { const button = event.target.closest('[data-wizard-step]'); if (button) showStep(Number(button.dataset.wizardStep)); });
  q('#wizard-next').onclick = () => showStep(Math.min(steps.length - 1, step + 1));
  q('#wizard-back').onclick = () => showStep(Math.max(0, step - 1));
  form.addEventListener('submit', event => {
    if (step !== steps.length - 1) { event.preventDefault(); event.stopImmediatePropagation(); showStep(step + 1); return; }
    if (!form.reportValidity()) { event.preventDefault(); event.stopImmediatePropagation(); }
  }, true);
  return {
    open(config, { canDelete = false, edit = false } = {}) {
      state = { ...config }; editing = edit; minUnits = Math.max(0, ...(config.items || []).map(item => item.start + item.height - 1));
      for (const key of ['name', 'site', 'location']) form.elements[key].value = config[key] || '';
      q('#rack-dialog-title').textContent = editing ? 'Настроим вашу стойку.' : 'Ваша стойка начинается здесь.';
      q('#delete-rack').hidden = !canDelete;
      q('#wizard-save').innerHTML = `${editing ? 'Сохранить стойку' : 'Создать стойку'} <span aria-hidden="true">→</span>`;
      form.querySelectorAll('[name="choice-units"]').forEach(input => {
        input.disabled = Number(input.value) < minUnits;
        input.closest('label').title = input.disabled ? `Оборудование занимает юниты до U${minUnits}. Сначала переместите его ниже.` : '';
      });
      q('#wizard-height-hint').textContent = minUnits ? `Оборудование занимает юниты до U${minUnits}. Меньшая высота недоступна, пока вы не переместите его ниже.` : 'Юниты считаются снизу вверх. Предусмотрите запас для будущего оборудования.';
      updatePreview(); showStep(0, false); dialog.showModal(); q('#wizard-step-title').focus();
    },
    showStep,
  };
}
