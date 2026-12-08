import { NOW, SHIFT, USERS, PATIENTS, CARES, HISTORY } from "./data/mock.js";

import { buildReport, saveReport } from "./utils/report.js";

import type { Patient, Care, HistoryEntry } from "./data/mock.js";

import type { AppUser } from "./types/user.js";
// Tipos

type Theme = "light" | "dark";
type Filter = "all" | "pending" | "completed";

interface AppState {
  now: string;
  filter: Filter;
  user: AppUser | null;
  theme: Theme;
  patients: Patient[];
  cares: Care[];
  history: HistoryEntry[];
  closedBy: string[];
  readonly shiftClosed: boolean;
  users: AppUser[];
}

interface HistoryData {
  type: string;
  text: string;
  author: string;
}

type NewCare = Omit<Care, "id" | "done" | "stepOneDone">;

// Configurações

const KEYS = {
  user: "ef:user",
  theme: "ef:theme",
  closedBy: "ef:closed-by",
  users: "ef:users",
  nurses: "ef:nurses",
};

const listeners = new Set<() => void>();

let sequence = 0;

// Funções auxiliares

const safe = <T>(fn: () => T, fallback: T | null = null): T | null => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

// Estado global

const state: AppState = {
  now: NOW,
  filter: "all",
  user: safe(() => {
    const stored = sessionStorage.getItem(KEYS.user);
    const user = stored ? (JSON.parse(stored) as AppUser) : null;
    return user?.profile ? user : null; // descarta sessão antiga, sem perfil
  }),
  theme: safe(() => localStorage.getItem(KEYS.theme) as Theme) ?? "light",
  patients: structuredClone(PATIENTS),
  cares: structuredClone(CARES),
  history: structuredClone(HISTORY),
  closedBy:
    safe(() => JSON.parse(localStorage.getItem(KEYS.closedBy) ?? "[]")) ?? [],

  // fechado se o próprio usuário ou a chefe encerrou
  get shiftClosed(): boolean {
    return (
      this.closedBy.includes(this.user?.coren ?? "") ||
      this.users.some(
        (u) => u.profile === "chefe" && this.closedBy.includes(u.coren),
      )
    );
  },
  users:
    safe(() => JSON.parse(localStorage.getItem(KEYS.users) ?? "null")) ??
    structuredClone(USERS),
};

// recupera as trocas de enfermeiro salvas
const savedNurses: Record<string, string> =
  safe(() => JSON.parse(localStorage.getItem(KEYS.nurses) ?? "{}")) ?? {};

state.patients.forEach((patient) => {
  patient.nurse = savedNurses[patient.id] ?? patient.nurse;
});

document.documentElement.dataset.theme = state.theme;

// Notificações

const emit = (): void => {
  listeners.forEach((listener) => listener());
};

const nextId = (prefix: string): string =>
  `${prefix}${Date.now()}-${++sequence}`;

const findCare = (id: string): Care | undefined =>
  state.cares.find((care) => care.id === id);

// API pública

export const getState = (): AppState => state;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

// Autenticação

export function login(coren: string, password: string): boolean {
  const found = state.users.find((user) => user.coren === coren);

  if (!found || !password) return false;

  state.user = { ...found };

  safe(() => sessionStorage.setItem(KEYS.user, JSON.stringify(state.user)));

  emit();

  return true;
}

export const isChief = (): boolean => state.user?.profile === "chefe";

export const getVisiblePatients = (): Patient[] =>
  isChief()
    ? state.patients
    : state.patients.filter((patient) => patient.nurse === state.user?.name);

export const getVisibleCares = (): Care[] => {
  const ids = new Set(getVisiblePatients().map((patient) => patient.id));

  return state.cares.filter((care) => ids.has(care.patientId));
};

export function logout(): void {
  state.user = null;

  safe(() => sessionStorage.removeItem(KEYS.user));

  emit();
}

// Tema

export function toggleTheme(): void {
  state.theme = state.theme === "dark" ? "light" : "dark";

  document.documentElement.dataset.theme = state.theme;

  safe(() => localStorage.setItem(KEYS.theme, state.theme));

  emit();
}

// Filtros

export function setFilter(filter: Filter): void {
  state.filter = filter;
  emit();
}

// Histórico

function pushHistory(
  patientId: string,
  { type, text, author }: HistoryData,
): void {
  state.history.unshift({
    id: nextId("h"),
    patientId,
    type,
    text,
    author,
    time: state.now,
    date: SHIFT.dateShort,
    current: true,
  });
}

// Cuidados

export function confirmMaterial(careId: string): void {
  // essa verificação garante que essa função só possa ser executava se o plantão estiver aberto
  if (state.shiftClosed) return;
  const care = findCare(careId);

  if (!care) return;

  care.stepOneDone = true;

  emit();
}

export function completeCare(careId: string): void {
  if (state.shiftClosed) return;
  const care = findCare(careId);

  if (!care) return;

  care.done = true;
  care.stepOneDone = true;

  pushHistory(care.patientId, {
    type: "Cuidado concluído",
    text: care.title,
    author: care.responsible,
  });

  emit();
}

export function addCare(data: NewCare): void {
  if (state.shiftClosed || !isChief()) return;
  state.cares.push({
    id: nextId("c"),
    done: false,
    stepOneDone: false,
    ...data,
  });

  emit();
}

// Adicionar histórico

export function addHistory(
  patientId: string,
  { type, text }: Pick<HistoryData, "type" | "text">,
): void {
  if (state.shiftClosed) return;
  if (!state.user) return;

  pushHistory(patientId, {
    type,
    text,
    author: state.user.name,
  });

  emit();
}

// Encerra o plantão

export function closeShift(): void {
  if (state.shiftClosed || !state.user) return;

  // a chefe também registra o relatório de quem ainda não encerrou
  const closing = isChief()
    ? [
        state.user,
        ...state.users.filter(
          (u) =>
            u.profile === "enfermeiro" && !state.closedBy.includes(u.coren),
        ),
      ]
    : [state.user];

  closing.forEach((user) => {
    saveReport(
      buildReport({
        cares: state.cares,
        patients: state.patients,
        now: state.now,
        user,
      }),
    );
    state.closedBy.push(user.coren);
  });

  safe(() =>
    localStorage.setItem(KEYS.closedBy, JSON.stringify(state.closedBy)),
  );
  emit();
}

// Verifica se o plantão está encerrado

export function isShiftClosed(): boolean {
  return state.shiftClosed;
}

// Equipe (somente a chefe)

function saveTeam(): void {
  safe(() => {
    localStorage.setItem(KEYS.users, JSON.stringify(state.users));
    localStorage.setItem(
      KEYS.nurses,
      JSON.stringify(
        Object.fromEntries(state.patients.map((p) => [p.id, p.nurse])),
      ),
    );
  });
}

export function addNurse(
  data: Pick<AppUser, "name" | "coren" | "uf" | "email" | "ward">,
): boolean {
  if (!isChief() || state.users.some((u) => u.coren === data.coren)) {
    return false;
  }

  state.users.push({
    ...data,
    role: "Enfermeira designada",
    profile: "enfermeiro",
  });

  saveTeam();
  emit();
  return true;
}

export function removeNurse(coren: string): void {
  const nurse = state.users.find((u) => u.coren === coren);

  if (!isChief() || nurse?.profile !== "enfermeiro") return;

  state.users = state.users.filter((u) => u.coren !== coren);
  state.patients.forEach((p) => {
    if (p.nurse === nurse.name) p.nurse = "";
  });

  saveTeam();
  emit();
}

export function assignNurse(patientId: string, name: string): void {
  const patient = state.patients.find((p) => p.id === patientId);

  if (!isChief() || !patient) return;

  patient.nurse = name;

  saveTeam();
  emit();
}
