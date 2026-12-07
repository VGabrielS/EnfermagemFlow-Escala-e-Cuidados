
import {
  NOW,
  SHIFT,
  USER,
  PATIENTS,
  CARES,
  HISTORY,
} from "./data/mock.js";

import type {
  Patient,
  Care,
  HistoryEntry,
} from "./data/mock.js";

// Tipos

type Theme = "light" | "dark";
type Filter = "all" | "pending" | "completed";

interface AppUser {
  name: string;
  role: string;
  coren: string;
}

interface AppState {
  now: string;
  filter: Filter;
  user: AppUser | null;
  theme: Theme;
  patients: Patient[];
  cares: Care[];
  history: HistoryEntry[];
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
};

const listeners = new Set<() => void>();

let sequence = 0;

// Funções auxiliares

const safe = <T>(
  fn: () => T,
  fallback: T | null = null,
): T | null => {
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

    return stored
      ? (JSON.parse(stored) as AppUser)
      : null;
  }),

  theme:
    safe(() => localStorage.getItem(KEYS.theme) as Theme) ??
    "light",

  patients: structuredClone(PATIENTS),
  cares: structuredClone(CARES),
  history: structuredClone(HISTORY),
};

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

// Mantida para compatibilidade com pages/login.ts.
// O login principal será realizado pelo formulário conectado ao backend.
export function login(
  coren: string,
  password: string,
): boolean {
  if (!/^\d{4,}$/.test(coren) || !password) {
    return false;
  }

  state.user = {
    ...USER,
    coren,
  };

  safe(() =>
    sessionStorage.setItem(
      KEYS.user,
      JSON.stringify(state.user),
    ),
  );

  emit();

  return true;
}

// Sincroniza o usuário autenticado pelo backend.
export function syncUserFromSession(): void {
  state.user = safe(() => {
    const stored = sessionStorage.getItem(KEYS.user);

    return stored
      ? (JSON.parse(stored) as AppUser)
      : null;
  });

  emit();
}

// Encerra a sessão.
export function logout(): void {
  state.user = null;

  safe(() => sessionStorage.removeItem(KEYS.user));
  safe(() => localStorage.removeItem("token"));
  safe(() => localStorage.removeItem("enfermeiro"));

  emit();

  window.location.assign("/");
}

// Tema

export function toggleTheme(): void {
  state.theme =
    state.theme === "dark" ? "light" : "dark";

  document.documentElement.dataset.theme = state.theme;

  safe(() =>
    localStorage.setItem(KEYS.theme, state.theme),
  );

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
  const care = findCare(careId);

  if (!care) return;

  care.stepOneDone = true;

  emit();
}

export function completeCare(careId: string): void {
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
  if (!state.user) return;

  pushHistory(patientId, {
    type,
    text,
    author: state.user.name,
  });

  emit();
}
