import { h } from '../utils/dom.js';
import { completeCare, confirmMaterial, getState } from '../store.js';
import { careState } from '../utils/care.js';
import { formatDuration, minutesUntil } from '../utils/time.js';
import { Button } from '../components/button.js';
import { TagList } from '../components/tagList.js';
import { closeModal, openModal } from './modal.js';
import { openPatientModal } from './patientModal.js';

function Step({ number, title, text, status, action }) {
  return h(
    'div',
    { class: `step step--${status}` },
    h('span', { class: 'step__badge' }, status === 'done' ? '✓' : number),
    h(
      'div',
      { class: 'step__body' },
      h('p', { class: 'step__title' }, title),
      h('p', { class: 'step__text' }, text),
      action && h('div', { class: 'step__action' }, action),
    ),
  );
}

function Countdown(care, now, state) {
  const minutes = minutesUntil(care.time, now);
  const late = state === 'late';
  return h(
    'div',
    { class: `countdown${late ? ' countdown--late' : ''}` },
    h('span', { class: 'countdown__label' }, late ? 'Atrasado há' : 'Tempo para aplicação'),
    h('span', { class: 'countdown__value' }, formatDuration(Math.abs(minutes))),
  );
}

export function openCareModal(careId) {
  openModal({
    size: 'sm',
    render: () => {
      const { cares, patients, now } = getState();
      const care = cares.find((c) => c.id === careId);
      const patient = patients.find((p) => p.id === care.patientId);
      const state = careState(care, now);
      const done = state === 'done';

      return {
        title: `Leito ${patient.bed}`,
        content: [
          h(
            'div',
            { class: 'care-head' },
            h('p', { class: 'care-head__time' }, care.time),
            h(
              'div',
              {},
              h('p', { class: 'muted-s' }, care.category),
              h('p', { class: 'care-head__title' }, care.title),
              h('p', { class: 'muted-s' }, `${patient.name} · ${care.responsible}`),
            ),
          ),
          !done && Countdown(care, now, state),
          TagList(patient.alerts),
          Step({
            number: 1,
            title: 'Separar o material',
            text: 'Buscar no posto ou na farmácia o material necessário para o procedimento.',
            status: care.stepOneDone ? 'done' : 'current',
            action: !care.stepOneDone && Button({ label: '✓ Material separado', onClick: () => confirmMaterial(care.id) }),
          }),
          Step({
            number: 2,
            title: 'Aplicar no paciente',
            text: `Ir ao leito ${patient.bed}, ${patient.name}. Conferir identificação na pulseira antes de realizar.`,
            status: done ? 'done' : care.stepOneDone ? 'current' : 'upcoming',
            action: care.stepOneDone && !done && Button({ label: '✓ Concluir cuidado', onClick: () => completeCare(care.id) }),
          }),
          Button({
            label: 'Ficha do paciente',
            variant: 'ghost',
            onClick: () => {
              closeModal();
              openPatientModal(patient.id);
            },
          }),
        ],
      };
    },
  });
}
