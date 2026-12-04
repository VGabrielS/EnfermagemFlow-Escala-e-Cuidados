import { h } from '../utils/dom.js';
import { SHIFT } from '../data/mock.js';
import { getState, setFilter } from '../store.js';
import { FILTERS, careState, progressOf } from '../utils/care.js';
import { Segmented } from './segmented.js';
import { PageHeader } from './pageHeader.js';

const HOUR_LABELS = ['19h', '21h', '23h', '01h', '03h', '05h', '07h'];

function ShiftProgress(cares, now) {
  const { done, total, percent } = progressOf(cares);
  return h(
    'section',
    { class: 'progress', 'aria-label': 'Progresso do plantão' },
    h('p', { class: 'progress__value' }, `${percent}%`),
    h(
      'div',
      { class: 'progress__body' },
      h(
        'div',
        { class: 'progress__top' },
        h('span', {}, `${SHIFT.name} · ${done} de ${total} cuidados registrados`),
        h('span', { class: 'progress__now' }, `Agora ${now}`),
      ),
      h(
        'div',
        { class: 'progress__track', role: 'progressbar', 'aria-valuenow': percent, 'aria-valuemin': 0, 'aria-valuemax': 100 },
        h('div', { class: 'progress__fill', style: `width:${percent}%` }),
      ),
      h('div', { class: 'progress__hours', 'aria-hidden': 'true' }, HOUR_LABELS.map((label) => h('span', {}, label))),
    ),
  );
}

function Toolbar(cares, now, view) {
  const states = cares.map((care) => careState(care, now));
  const items = FILTERS.map(({ value, label, match }) => ({
    value,
    label,
    count: states.filter(match).length,
  }));

  return h(
    'div',
    { class: 'toolbar' },
    Segmented({ items, value: getState().filter, label: 'Filtrar cuidados', onChange: setFilter }),
    Segmented({
      items: [
        { value: 'grade', label: 'Grade' },
        { value: 'lista', label: 'Lista' },
      ],
      value: view,
      label: 'Modo de visualização',
      onChange: (next) => {
        location.hash = next === 'grade' ? '#/aprazamento' : '#/leitos';
      },
    }),
  );
}

export function ShiftOverview(view) {
  const { cares, now } = getState();
  return [
    PageHeader('Meus leitos', `${SHIFT.name}, ${SHIFT.window} · ${SHIFT.date}`),
    ShiftProgress(cares, now),
    Toolbar(cares, now, view),
  ];
}
