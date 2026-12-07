import { NOW, SHIFT, PATIENTS, CARES, HISTORY } from "./data/mock.js";
import { api, ApiError, setToken } from "./api.js";

import type { Patient, Care, HistoryEntry } from "./data/mock.js";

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
    return stored ? (JSON.parse(stored) as AppUser) : null;
  }),
  theme: safe(() => localStorage.getItem(KEYS.theme) as Theme) ?? "light",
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

interface LoginResponse {
  token: string;
  enfermeiro: {
    id: string;
    nome: string;
    email: string;
    coren: string;
    cargo: "enfermeiro" | "chefe";
  };
  plantao: unknown | null;
}

const CARGOS = { enfermeiro: "Enfermeiro(a)", chefe: "Enfermeiro(a) chefe" };

// Devolve null se deu certo, ou a mensagem de erro para mostrar na tela.
export async function login(
  coren: string,
  password: string,
): Promise<string | null> {
  if (!/^\d{4,}$/.test(coren) || !password) return "Coren ou senha inválidos.";

  try {
    const r = await api<LoginResponse>("/auth/login", {
      method: "POST",
      body: { coren, password },
    });

    setToken(r.token);
    state.user = {
      name: r.enfermeiro.nome,
      role: CARGOS[r.enfermeiro.cargo],
      coren: r.enfermeiro.coren,
    };

    safe(() => sessionStorage.setItem(KEYS.user, JSON.stringify(state.user)));
    emit();
    return null;
  } catch (erro) {
    return erro instanceof ApiError ? erro.message : "Erro inesperado.";
  }
}

export function logout(): void {
  state.user = null;
  setToken(null)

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
