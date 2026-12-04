import { h } from '../utils/dom.js';
import { getState } from '../store.js';
import { FILTERS, careState, caresOf, hasLate } from '../utils/care.js';
import { shiftOffset } from '../utils/time.js';
import { AttentionBoards } from '../components/boards.js';
import { CareChip } from '../components/careChip.js';
import { ShiftOverview } from '../components/shiftOverview.js';
import { openCareModal } from '../modals/careModal.js';

const HOURS = Array.from({ length: 7 }, (_, index) => ({
  offset: index * 2,
  label: `${String((19 + index * 2) % 24).padStart(2, '0')}h`,
}));

const hourAt = ({ offset, label }) =>
  h('span', { class: `timeline__hour${offset === 12 ? ' timeline__hour--end' : ''}`, style: `--h:${offset}` }, label);

function BedRow(patient, { cares, now, filter }) {
  const match = FILTERS.find((item) => item.value === filter).match;
  const visible = caresOf(cares, patient.id).filter((care) => match(careState(care, now)));
  return h(
    'div',
    { class: 'timeline__row' },
    h('span', { class: `timeline__bed${hasLate(caresOf(cares, patient.id), now) ? ' is-late' : ''}` }, patient.bed),
    h('span', { class: 'timeline__patient' }, patient.shortName),
    visible.map((care) => CareChip(care, now, () => openCareModal(care.id))),
  );
}

function Timeline() {
  const { patients, cares, now, filter } = getState();
  const nowOffset = shiftOffset(now) / 60;

  return h(
    'div',
    { class: 'schedule' },
    h(
      'div',
      { class: 'timeline' },
      h('div', { class: 'timeline__hours' }, h('span', { class: 'timeline__bed-label' }, 'Leito'), HOURS.map(hourAt)),
      patients.map((patient) => BedRow(patient, { cares, now, filter })),
      h('div', { class: 'timeline__now', style: `--h:${nowOffset}` }),
      h('span', { class: 'timeline__now-badge', style: `--h:${nowOffset}` }, now),
    ),
  );
}

export const SchedulePage = () => [...ShiftOverview('grade'), Timeline(), AttentionBoards()];
