import { shiftOffset } from './time.js';

export const careState = (care, now) => {
  if (care.done) return 'done';
  return shiftOffset(care.time) < shiftOffset(now) ? 'late' : 'pending';
};

export const careVisual = (care, now) => {
  const state = careState(care, now);
  return state === 'pending' && care.category === 'Medicação' ? 'medication' : state;
};

export const FILTERS = [
  { value: 'all', label: 'Todos', match: () => true },
  { value: 'pending', label: 'Pendentes', match: (state) => state !== 'done' },
  { value: 'late', label: 'Atrasados', match: (state) => state === 'late' },
  { value: 'done', label: 'Concluídos', match: (state) => state === 'done' },
];

export const byTime = (a, b) => shiftOffset(a.time) - shiftOffset(b.time);

export const caresOf = (cares, patientId) => cares.filter((c) => c.patientId === patientId).sort(byTime);

export const hasLate = (cares, now) => cares.some((c) => careState(c, now) === 'late');

export const progressOf = (cares) => {
  const done = cares.filter((c) => c.done).length;
  return { done, total: cares.length, percent: cares.length ? Math.round((done / cares.length) * 100) : 0 };
};

export const nextDose = (patient, now) => {
  const upcoming = patient.meds
    .flatMap((med) => med.times)
    .filter((time) => shiftOffset(time) > shiftOffset(now))
    .sort((a, b) => shiftOffset(a) - shiftOffset(b));
  return upcoming[0] ?? null;
};
