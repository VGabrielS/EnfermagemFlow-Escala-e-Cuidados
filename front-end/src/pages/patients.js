import { h, plural } from '../utils/dom.js';
import { SHIFT } from '../data/mock.js';
import { getState } from '../store.js';
import { careState, caresOf, hasLate, nextDose } from '../utils/care.js';
import { Button } from '../components/button.js';
import { DoseTime } from '../components/doseTime.js';
import { PageHeader } from '../components/pageHeader.js';
import { TagList } from '../components/tagList.js';
import { openPatientModal } from '../modals/patientModal.js';

const label = (text) => h('p', { class: 'section-label' }, text);

function footStatus(cares, now) {
  const states = cares.map((care) => careState(care, now));
  const late = states.filter((state) => state === 'late').length;
  const pending = states.filter((state) => state === 'pending').length;
  return late
    ? { text: plural(late, 'atrasado', 'atrasados'), danger: true }
    : { text: plural(pending, 'pendente', 'pendentes'), danger: false };
}

function PatientCard(patient, { cares, now }) {
  const patientCares = caresOf(cares, patient.id);
  const next = nextDose(patient, now);
  const status = footStatus(patientCares, now);

  return h(
    'article',
    { class: 'patient-card' },
    h(
      'header',
      { class: 'patient-card__head' },
      h('span', { class: `patient-card__bed${hasLate(patientCares, now) ? ' is-late' : ''}` }, patient.bed),
      h(
        'div',
        { class: 'patient-card__who' },
        h('h2', { class: 'patient-card__name' }, patient.name),
        h('p', { class: 'patient-card__info' }, `${patient.age} anos · ${patient.ward}`),
      ),
      h('div', { class: 'next-dose' }, 'Próxima dose', h('span', { class: 'next-dose__time' }, next ?? '--:--')),
    ),
    h(
      'div',
      { class: 'patient-card__body' },
      label('Pontos de atenção'),
      TagList(patient.alerts),
      label('Resumo'),
      h('p', { class: 'summary' }, patient.summary),
      label('Medicação'),
      h(
        'div',
        {},
        patient.meds.map((med) =>
          h(
            'div',
            { class: 'med-row' },
            h('span', {}, med.name),
            h('span', { class: 'med-row__times' }, med.times.map((time) => DoseTime(time, time === next))),
          ),
        ),
      ),
    ),
    h(
      'footer',
      { class: 'patient-card__foot' },
      h('span', { class: 'foot-label' }, 'Designado'),
      h('span', { class: 'foot-name' }, patient.nurse),
      h(
        'div',
        { class: 'foot-actions' },
        h('span', { class: `foot-status${status.danger ? ' foot-status--danger' : ''}` }, status.text),
        Button({ label: 'Histórico', variant: 'ghost', onClick: () => openPatientModal(patient.id, 'historico') }),
        Button({ label: 'Abrir ficha', variant: 'secondary', onClick: () => openPatientModal(patient.id) }),
      ),
    ),
  );
}

export function PatientsPage() {
  const { patients, cares, now } = getState();
  return [
    PageHeader('Meus pacientes', `${plural(patients.length, 'leito ocupado', 'leitos ocupados')} · ${now}`),
    h('div', { class: 'patient-grid' }, patients.map((patient) => PatientCard(patient, { cares, now }))),
  ];
}
