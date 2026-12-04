import { NOW, SHIFT, USER, PATIENTS, CARES, HISTORY } from './data/mock.js';

const KEYS = { user: 'ef:user', theme: 'ef:theme' };
const listeners = new Set();
let sequence = 0;

const safe = (fn, fallback = null) => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

const state = {
  now: NOW,
  filter: 'all',
  user: safe(() => JSON.parse(sessionStorage.getItem(KEYS.user))),
  theme: safe(() => localStorage.getItem(KEYS.theme)) ?? 'light',
  patients: structuredClone(PATIENTS),
  cares: structuredClone(CARES),
  history: structuredClone(HISTORY),
};

document.documentElement.dataset.theme = state.theme;

const emit = () => listeners.forEach((listener) => listener());
const nextId = (prefix) => `${prefix}${Date.now()}-${++sequence}`;
const findCare = (id) => state.cares.find((care) => care.id === id);

export const getState = () => state;

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function login(coren, password) {
  if (!/^\d{4,}$/.test(coren) || !password) return false;
  state.user = { ...USER, coren };
  safe(() => sessionStorage.setItem(KEYS.user, JSON.stringify(state.user)));
  emit();
  return true;
}

export function logout() {
  state.user = null;
  safe(() => sessionStorage.removeItem(KEYS.user));
  emit();
}

export function toggleTheme() {
  state.theme = state.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = state.theme;
  safe(() => localStorage.setItem(KEYS.theme, state.theme));
  emit();
}

export function setFilter(filter) {
  state.filter = filter;
  emit();
}

function pushHistory(patientId, { type, text, author }) {
  state.history.unshift({
    id: nextId('h'),
    patientId,
    type,
    text,
    author,
    time: state.now,
    date: SHIFT.dateShort,
    current: true,
  });
}

export function confirmMaterial(careId) {
  findCare(careId).stepOneDone = true;
  emit();
}

export function completeCare(careId) {
  const care = findCare(careId);
  care.done = true;
  care.stepOneDone = true;
  pushHistory(care.patientId, { type: 'Cuidado concluído', text: care.title, author: care.responsible });
  emit();
}

export function addCare(data) {
  state.cares.push({ id: nextId('c'), done: false, stepOneDone: false, ...data });
  emit();
}

export function addHistory(patientId, { type, text }) {
  pushHistory(patientId, { type, text, author: state.user.name });
  emit();
}
