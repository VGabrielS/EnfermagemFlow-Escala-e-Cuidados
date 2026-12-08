import { api, ApiError, getToken, setToken } from "./api.js";
import { setShiftStartHour } from "./utils/time.js";
import {
  categoryToApi,
  hhmm,
  recordTypeToApi,
  shiftFromClock,
  shiftFromPlantao,
  timeToISO,
  toCare,
  toHistory,
  toPatient,
} from "./mappers.js";

import type {
  PacienteAPI,
  PlantaoAPI,
  Ref,
  RegistroAPI,
  Shift,
  TarefaAPI,
} from "./mappers.js";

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
  shift: Shift;
  notice: string | null;
  wards: string[];
  staff: Ref[]; 
  patients: Patient[];
  cares: Care[];
  history: HistoryEntry[];
}

type NewCare = Omit<Care, "id" | "done" | "stepOneDone">;

// Configurações

const KEYS = {
  user: "ef:user",
  theme: "ef:theme",
};

const listeners = new Set<() => void>();

// Funções auxiliares

const safe = <T>(fn: () => T, fallback: T | null = null): T | null => {
  try {
    return fn();
  } catch {
    return fallback;
  }
};

// Estado global

const shiftInicial = shiftFromClock(new Date());
setShiftStartHour(shiftInicial.startHour);

const state: AppState = {
  now: hhmm(new Date()),
  filter: "all",
  user: safe(() => {
    const stored = sessionStorage.getItem(KEYS.user);
    return stored ? (JSON.parse(stored) as AppUser) : null;
  }),
  theme: safe(() => localStorage.getItem(KEYS.theme) as Theme) ?? "light",
  shift: shiftInicial,
  notice: null,
  wards: [],
  staff: [],
  patients: [],
  cares: [],
  history: [],
};

document.documentElement.dataset.theme = state.theme;

// Notificações

const emit = (): void => {
  listeners.forEach((listener) => listener());
};

// API pública

export const getState = (): AppState => state;

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

// Carregamento dos dados reais

function aplicarPlantao(shift: Shift): void {
  state.shift = shift;
  setShiftStartHour(shift.startHour);
}

async function carregarDados(): Promise<void> {
  // Rodada 1: tudo o que não depende do plantão
  const [alas, enfermeiros, pacientes, plantao] = await Promise.all([
    api<{ dados: Ref[] }>("/alas"),
    api<{ dados: Ref[] }>("/enfermeiros"),
    api<{ dados: PacienteAPI[] }>("/pacientes"),
    api<PlantaoAPI>("/plantao/atual").catch((erro: unknown) => {
      // Entrou sem escala neste plantão: não é erro, só não há cuidados para mostrar.
      if (erro instanceof ApiError && erro.codigo === "SEM_PLANTAO") return null;
      throw erro;
    }),
  ]);

  state.wards = alas.dados.map((ala) => ala.nome);
  state.staff = enfermeiros.dados;
  state.patients = pacientes.dados.map(toPatient);

  if (plantao) {
    aplicarPlantao(shiftFromPlantao(plantao));
    state.notice = null;
  } else {
    aplicarPlantao(shiftFromClock(new Date()));
    state.notice = "você não está escalado neste plantão";
  }

  // Rodada 2: cuidados do plantão e histórico de cada paciente
  const idsDosPacientes = new Set(state.patients.map((p) => p.id));

  const [tarefas, historicos] = await Promise.all([
    plantao
      ? api<{ dados: TarefaAPI[] }>(
          `/tarefas?data=${plantao.data}&turno=${plantao.turno}`,
        )
      : Promise.resolve({ dados: [] as TarefaAPI[] }),
    Promise.all(
      state.patients.map((paciente) =>
        api<{ dados: RegistroAPI[] }>(`/pacientes/${paciente.id}/registros`).then(
          (r) =>
            r.dados.map((registro) =>
              toHistory(registro, paciente.id, state.shift),
            ),
        ),
      ),
    ),
  ]);

  state.cares = tarefas.dados
    .filter((t) => t.status !== "cancelada" && idsDosPacientes.has(t.paciente.id))
    .map(toCare);

  state.history = historicos.flat();
}

// Carrega e trata os erros: sessão vencida volta ao login; outros viram aviso na tela.
async function recarregar(): Promise<void> {
  try {
    await carregarDados();
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      logout();
      return;
    }
    console.error(erro);
    state.notice =
      erro instanceof ApiError ? erro.message : "erro ao carregar os dados";
  }

  emit();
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
    await recarregar();
    return null;
  } catch (erro) {
    return erro instanceof ApiError ? erro.message : "Erro inesperado.";
  }
}

export function logout(): void {
  state.user = null;
  state.notice = null;
  state.wards = [];
  state.staff = [];
  state.patients = [];
  state.cares = [];
  state.history = [];
  state.filter = "all";
  setToken(null);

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

// Ações (falam com a API e depois recarregam os dados)

async function executar(chamada: () => Promise<unknown>): Promise<boolean> {
  try {
    await chamada();
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      logout();
      return false;
    }

    // 409: outra pessoa mexeu antes. Recarrega para mostrar o estado real.
    if (erro instanceof ApiError && erro.status === 409) {
      await recarregar();
    }

    alert(
      erro instanceof ApiError
        ? erro.message
        : "Erro de conexão. Tente novamente.",
    );
    return false;
  }

  await recarregar();
  return true;
}

// Cuidados

export function confirmMaterial(careId: string): Promise<boolean> {
  return executar(() => api(`/tarefas/${careId}/material`, { method: "PATCH" }));
}

export function completeCare(careId: string): Promise<boolean> {
  return executar(() => api(`/tarefas/${careId}/concluir`, { method: "PATCH" }));
}

export function addCare(data: NewCare): Promise<boolean> {
  // ⚠ confira os nomes dos campos de Care (title, procedure, time, category...)
  const responsavel = state.staff.find((e) => e.nome === data.responsible);

  return executar(() =>
    api("/tarefas", {
      method: "POST",
      body: {
        tarefa: data.title,
        categoria: categoryToApi(data.category),
        procedimento: data.procedure,
        horario_limite: timeToISO(data.time, state.shift),
        paciente_id: data.patientId,
        prioridade: data.priority === "high" ? "alta" : "normal",
        ...(responsavel ? { enfermeiro_id: responsavel.id } : {}),
      },
    }),
  );
}

// Histórico

export function addHistory(
  patientId: string,
  { type, text }: Pick<HistoryEntry, "type" | "text">,
): Promise<boolean> {
  if (!state.user) return Promise.resolve(false);

  return executar(() =>
    api(`/pacientes/${patientId}/registros`, {
      method: "POST",
      body: { tipo: recordTypeToApi(type), texto: text },
    }),
  );
}

// Sessão e relógio

let relogio: number | undefined;

function atualizarRelogio(): void {
  const agora = hhmm(new Date());
  if (agora === state.now) return;

  state.now = agora;

  // Modais redesenham a cada emit; não apagar o que a pessoa está digitando.
  if (document.querySelector(".overlay")) return;

  emit();
}

// Chamar uma vez no main.ts, ao iniciar o app.
export async function iniciarSessao(): Promise<void> {
  if (state.user && !getToken()) {
    logout(); // usuário salvo, mas token perdido
  } else if (state.user) {
    await recarregar(); // F5: busca os dados de novo
  }

  if (relogio === undefined) {
    relogio = window.setInterval(atualizarRelogio, 30_000);
  }
}