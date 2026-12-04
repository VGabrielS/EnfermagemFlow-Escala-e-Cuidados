import { h } from '../utils/dom.js';
import { addHistory, getState } from '../store.js';
import { RECORD_TYPES } from '../data/mock.js';
import { caresOf, nextDose } from '../utils/care.js';
import { Button } from '../components/button.js';
import { CareRow } from '../components/careRow.js';
import { DoseTime } from '../components/doseTime.js';
import { Field } from '../components/fields.js';
import { Segmented } from '../components/segmented.js';
import { TagList } from '../components/tagList.js';
import { openModal } from './modal.js';

const label = (text) => h('p', { class: 'section-label' }, text);

function SheetTab({ patient, cares, now }) {
  const next = nextDose(patient, now);
  return [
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
    label('Cuidados no plantão'),
    h('div', { class: 'care-box' }, cares.map((care) => CareRow(care, { now, compact: true }))),
  ];
}

function HistoryItem(entry) {
  return h(
    'div',
    { class: 'history-item' },
    h(
      'div',
      { class: 'history-item__when' },
      h('span', { class: 'history-item__time' }, entry.time),
      h('span', { class: 'history-item__sub' }, entry.current ? 'Plantão atual' : entry.date),
    ),
    h(
      'div',
      { class: 'history-item__body' },
      h(
        'p',
        { class: 'history-item__type' },
        entry.type,
        h('span', { class: 'history-item__author' }, ` · ${entry.author}`),
      ),
      h('p', { class: 'history-item__text' }, entry.text),
    ),
  );
}

function HistoryTab({ patient, entries }) {
  const onSubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = String(data.get('text')).trim();
    if (text) addHistory(patient.id, { type: data.get('type'), text });
  };

  return [
    h(
      'form',
      { class: 'history-form', onSubmit },
      Field({ label: 'Tipo de registro', name: 'type', options: RECORD_TYPES, value: RECORD_TYPES[0] }),
      Field({ label: 'Registro', name: 'text', placeholder: 'Ex.: Paciente refere dor 4/10, sem sinais flogísticos' }),
      h('div', { class: 'history-form__actions' }, Button({ label: '+ Adicionar ao histórico', type: 'submit' })),
    ),
    h('p', { class: 'muted-s' }, `${entries.length} ${entries.length === 1 ? 'registro' : 'registros'}`),
    h('div', {}, entries.map(HistoryItem)),
  ];
}

export function openPatientModal(patientId, initialTab = 'ficha') {
  let tab = initialTab;

  openModal({
    size: 'lg',
    render: ({ refresh }) => {
      const { patients, cares, history, now } = getState();
      const patient = patients.find((p) => p.id === patientId);
      const entries = history.filter((entry) => entry.patientId === patientId);

      const tabs = Segmented({
        block: true,
        label: 'Seções da ficha',
        value: tab,
        items: [
          { value: 'ficha', label: 'Ficha' },
          { value: 'historico', label: 'Histórico', count: entries.length },
        ],
        onChange: (next) => {
          tab = next;
          refresh();
        },
      });

      return {
        title: `Leito ${patient.bed}`,
        content: [
          h(
            'div',
            { class: 'sheet-head' },
            h(
              'div',
              {},
              h('p', { class: 'sheet-head__name' }, patient.name),
              h('p', { class: 'muted-s' }, `${patient.age} anos · ${patient.ward}`),
            ),
            h(
              'div',
              { class: 'next-dose' },
              'Próxima dose',
              h('span', { class: 'next-dose__time' }, nextDose(patient, now) ?? '--:--'),
            ),
          ),
          tabs,
          ...(tab === 'ficha'
            ? SheetTab({ patient, cares: caresOf(cares, patientId), now })
            : HistoryTab({ patient, entries })),
        ],
      };
    },
  });
}
