import { h } from '../utils/dom.js';
import { getState } from '../store.js';
import { FILTERS, careState, caresOf, hasLate } from '../utils/care.js';
import { Button } from '../components/button.js';
import { CareRow } from '../components/careRow.js';
import { ShiftOverview } from '../components/shiftOverview.js';
import { openCareModal } from '../modals/careModal.js';
import { openPatientModal } from '../modals/patientModal.js';

function BedCard(patient, { cares, now, filter }) {
  const all = caresOf(cares, patient.id);
  const match = FILTERS.find((item) => item.value === filter).match;
  const visible = all.filter((care) => match(careState(care, now)));

  return h(
    'section',
    { class: 'bed-card' },
    h(
      'header',
      { class: 'bed-card__head' },
      h(
        'div',
        { class: 'bed-card__id' },
        'Leito',
        h(
          'div',
          {},
          h('p', { class: `bed-card__number${hasLate(all, now) ? ' is-late' : ''}` }, patient.bed),
          h('p', { class: 'bed-card__patient' }, patient.shortName),
        ),
      ),
      Button({ label: 'Ficha', variant: 'ghost', onClick: () => openPatientModal(patient.id) }),
    ),
    visible.map((care) => CareRow(care, { now, onOpen: (target) => openCareModal(target.id) })),
  );
}

function BedList() {
  const { patients, cares, now, filter } = getState();
  return h('div', { class: 'bed-list' }, patients.map((patient) => BedCard(patient, { cares, now, filter })));
}

export const BedListPage = () => [...ShiftOverview('lista'), BedList()];
