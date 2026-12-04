import { h } from '../utils/dom.js';
import { getState } from '../store.js';
import { byTime, careState } from '../utils/care.js';
import { formatDuration, minutesUntil } from '../utils/time.js';
import { openCareModal } from '../modals/careModal.js';

function Board({ title, rows, empty, tone }) {
  return h(
    'section',
    { class: 'board' },
    h(
      'div',
      { class: `board__head${tone === 'danger' ? ' board__head--danger' : ''}` },
      h('h2', {}, title),
      h('span', { class: 'board__count' }, rows.length),
    ),
    rows.length ? rows : h('p', { class: 'board__empty' }, empty),
  );
}

function BoardRow({ care, bed, patientName, timeLabel, tone }) {
  const danger = tone === 'danger';
  return h(
    'button',
    { type: 'button', class: 'board__row', onClick: () => openCareModal(care.id) },
    h('span', { class: `board__bed${danger ? ' board__bed--danger' : ''}` }, bed),
    h(
      'span',
      { class: 'board__text' },
      h('span', { class: 'board__title' }, care.title),
      h('span', { class: 'board__detail' }, `${care.time} · ${patientName}`),
    ),
    h('span', { class: `board__time${danger ? ' board__time--danger' : ''}` }, timeLabel),
  );
}

export function AttentionBoards() {
  const { cares, patients, now } = getState();
  const patientOf = (care) => patients.find((p) => p.id === care.patientId);
  const toRow = (care, timeLabel, tone) =>
    BoardRow({ care, bed: patientOf(care).bed, patientName: patientOf(care).name, timeLabel, tone });
  const sorted = [...cares].sort(byTime);

  const late = sorted.filter((c) => careState(c, now) === 'late');
  const high = sorted.filter((c) => c.priority === 'high' && !c.done);
  const medication = sorted.filter((c) => c.category === 'Medicação' && careState(c, now) === 'pending');

  return h(
    'div',
    { class: 'boards' },
    Board({
      title: 'Atrasados',
      tone: 'danger',
      rows: late.map((c) => toRow(c, `há ${formatDuration(-minutesUntil(c.time, now))}`, 'danger')),
    }),
    Board({
      title: 'Prioridade alta',
      empty: 'Nenhum cuidado de prioridade alta pendente.',
      rows: high.map((c) => toRow(c, careState(c, now) === 'late' ? 'atrasado' : `em ${formatDuration(minutesUntil(c.time, now))}`)),
    }),
    Board({
      title: 'Medicação',
      rows: medication.map((c) => toRow(c, `em ${formatDuration(minutesUntil(c.time, now))}`)),
    }),
  );
}
