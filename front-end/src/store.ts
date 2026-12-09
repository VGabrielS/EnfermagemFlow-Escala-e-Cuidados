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
  toReport,
} from "./mappers.js";

import type {
  PacienteAPI,
  PlantaoAPI,
  EnfermeiroAPI,
  RelatorioAPI,
  Ref,
  RegistroAPI,
  Shift,
  TarefaAPI,
} from "./mappers.js";

import type { Patient, Care, HistoryEntry } from "./data/mock.js";

import type { AppUser } from "./types/user.js";
import type { ShiftReport } from "./utils/report.js";
import type { FilterValue } from "./utils/care.js";

// Tipos

type Theme = "light" | "dark";
type Filter = FilterValue;

interface AppState {
  now: string;
  filter: Filter;
  page: number;
  ward: string | null;
  user: AppUser | null;
  theme: Theme;
  shift: Shift;
  notice: string | null;
  wards: string[];
  staff: EnfermeiroAPI[];
  patients: Patient[];
  cares: Care[];
  history: HistoryEntry[];
  shiftClosed: boolean;
  reports: ShiftReport[];
  teamPage: number;
  patientsPage: number;
}

type NewCare = Omit<
  Care,
  "id" | "done" | "stepOneDone" | "completedAt" | "completedBy"
>;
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
  page: 1,
  ward: null,
  user: safe(() => {
    const stored = sessionStorage.getItem(KEYS.user);
    const user = stored ? (JSON.parse(stored) as AppUser) : null;
    return user?.profile ? user : null; // descarta sessão antiga, sem perfil
  }),
  theme: safe(() => localStorage.getItem(KEYS.theme) as Theme) ?? "light",
  shift: shiftInicial,
  notice: null,
  wards: [],
  staff: [],
  patients: [],
  cares: [],
  history: [],
  shiftClosed: false,
  reports: [],

  teamPage: 1,
  patientsPage: 1,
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

let alasRef: Ref[] = [];

async function carregarDados(): Promise<void> {
  // Rodada 1: tudo o que não depende do plantão
  const [alas, enfermeiros, pacientes, plantao] = await Promise.all([
    api<{ dados: Ref[] }>("/alas"),
    api<{ dados: EnfermeiroAPI[] }>("/enfermeiros"),
    api<{ dados: PacienteAPI[] }>("/pacientes"),
    api<PlantaoAPI>("/plantao/atual").catch((erro: unknown) => {
      // Entrou sem escala neste plantão: não é erro, só não há cuidados para mostrar.
      if (erro instanceof ApiError && erro.codigo === "SEM_PLANTAO")
        return null;
      throw erro;
    }),
  ]);
  alasRef = alas.dados;

  state.wards = alas.dados.map((ala) => ala.nome);
  state.staff = enfermeiros.dados;
  state.patients = pacientes.dados.map(toPatient);

  if (plantao) {
    aplicarPlantao(shiftFromPlantao(plantao));
    state.shiftClosed = plantao.encerrado_em !== null;
    state.notice = state.shiftClosed ? "plantão encerrado" : null;
  } else {
    aplicarPlantao(shiftFromClock(new Date()));
    state.shiftClosed = false;
    state.notice = "você não está escalado neste plantão";
  }

  // Rodada 2: cuidados do plantão (o histórico é buscado ao abrir a ficha)
  const idsDosPacientes = new Set(state.patients.map((p) => p.id));

  const tarefas = plantao
    ? await api<{ dados: TarefaAPI[] }>(
        `/tarefas?data=${plantao.data}&turno=${plantao.turno}`,
      )
    : { dados: [] as TarefaAPI[] };

  state.cares = tarefas.dados
    .filter(
      (t) => t.status !== "cancelada" && idsDosPacientes.has(t.paciente.id),
    )
    .map(toCare);
}

// Histórico sob demanda: um paciente por vez, ao abrir a ficha
const historicosCarregados = new Set<string>();

export const historyLoaded = (patientId: string): boolean =>
  historicosCarregados.has(patientId);

export async function loadHistory(patientId: string): Promise<void> {
  try {
    const r = await api<{ dados: RegistroAPI[] }>(
      `/pacientes/${patientId}/registros`,
    );

    state.history = [
      ...state.history.filter((entry) => entry.patientId !== patientId),
      ...r.dados.map((registro) => toHistory(registro, patientId, state.shift)),
    ];
    historicosCarregados.add(patientId);
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      logout();
      return;
    }
    console.error(erro);
  }

  emit();
}
let carregando = 0;

// Carrega e trata os erros: sessão vencida volta ao login; outros viram aviso na tela.
async function recarregar(): Promise<void> {
  carregando++;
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
  } finally {
    carregando--;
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
      profile: r.enfermeiro.cargo,
    };

    safe(() => sessionStorage.setItem(KEYS.user, JSON.stringify(state.user)));
    await recarregar();
    return null;
  } catch (erro) {
    return erro instanceof ApiError ? erro.message : "Erro inesperado.";
  }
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

// Tela inicial (grade, lista, progresso e painéis): os visíveis, só da ala escolhida
export const getScopedPatients = (): Patient[] =>
  state.ward
    ? getVisiblePatients().filter((patient) => patient.ward === state.ward)
    : getVisiblePatients();

export const getScopedCares = (): Care[] => {
  const ids = new Set(getScopedPatients().map((patient) => patient.id));

  return state.cares.filter((care) => ids.has(care.patientId));
};

export function logout(): void {
  state.user = null;
  state.notice = null;
  state.wards = [];
  state.staff = [];
  state.patients = [];
  state.cares = [];
  state.history = [];
  historicosCarregados.clear();
  state.reports = [];
  relatoriosCarregados = false;
  state.filter = "all";
  state.page = 1;
  state.teamPage = 1;
  state.patientsPage = 1;
  alasRef = [];
  state.ward = null;
  state.shiftClosed = false;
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
  state.page = 1; // outro filtro, outra lista: volta para a primeira página
  emit();
}

// Filtro de ala da tela inicial (null = todas as alas)
export function setWard(ward: string | null): void {
  state.ward = ward || null;
  state.page = 1; 
  state.patientsPage = 1;
  emit();
}

// Paginação da tela Pacientes
export function setPatientsPage(page: number): void {
  state.patientsPage = Math.max(1, Math.floor(page));
  emit();
}

// Paginação da grade e da lista de leitos
export function setPage(page: number): void {
  state.page = Math.max(1, Math.floor(page));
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
  // só executa se o plantão estiver aberto
  if (state.shiftClosed) return Promise.resolve(false);

  return executar(() =>
    api(`/tarefas/${careId}/material`, { method: "PATCH" }),
  );
}

export async function completeCare(careId: string): Promise<boolean> {
  if (state.shiftClosed) return false;

  const patientId = state.cares.find((c) => c.id === careId)?.patientId;

  const ok = await executar(() =>
    api(`/tarefas/${careId}/concluir`, { method: "PATCH" }),
  );

  // concluir gera um registro "Cuidado concluído" no histórico do paciente
  if (ok && patientId && historyLoaded(patientId)) await loadHistory(patientId);
  return ok;
}

export function addCare(data: NewCare): Promise<boolean> {
  if (state.shiftClosed || !isChief()) return Promise.resolve(false);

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
export async function addHistory(
  patientId: string,
  { type, text }: Pick<HistoryEntry, "type" | "text">,
): Promise<boolean> {
  if (state.shiftClosed || !state.user) return false;

  const ok = await executar(() =>
    api(`/pacientes/${patientId}/registros`, {
      method: "POST",
      body: { tipo: recordTypeToApi(type), texto: text },
    }),
  );

  if (ok) await loadHistory(patientId);
  return ok;
}

// Sessão e relógio

let relogio: number | undefined;

function atualizarRelogio(): void {
  const agora = hhmm(new Date());
  if (agora === state.now) return;

  state.now = agora;

  // Tela de login: só troca a hora, sem redesenhar (não apaga coren e senha)
  if (!state.user) {
    const hora = document.querySelector(".login__time");
    if (hora) hora.textContent = agora;
    return;
  }

  // Modais redesenham a cada emit; não apagar o que a pessoa está digitando.
  if (document.querySelector(".overlay")) return;

  emit();
}

// Encerra o plantão (só o do usuário logado). O servidor grava o relatório na hora.

let encerrando = false;

export async function closeShift(): Promise<boolean> {
  if (state.shiftClosed || !state.user || encerrando) return false;

  encerrando = true; // evita dois cliques seguidos (o segundo daria 409)
  const ok = await executar(() =>
    api("/plantao/encerrar", { method: "PATCH" }),
  );
  encerrando = false;

  if (ok) await loadReports(); // traz o relatório que acabou de ser gravado
  return ok;
}

// Relatórios de turno (gravados no servidor; enfermeiro vê os dele, chefe vê todos)

let relatoriosCarregados = false;
let buscandoRelatorios = false;

export const reportsLoaded = (): boolean => relatoriosCarregados;

export async function loadReports(): Promise<void> {
  if (buscandoRelatorios || !state.user) return;
  buscandoRelatorios = true;

  try {
    const r = await api<{ dados: RelatorioAPI[] }>("/relatorios");
    state.reports = r.dados.map(toReport);
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      buscandoRelatorios = false;
      logout();
      return;
    }
    console.error(erro);
    state.notice = "erro ao carregar os relatórios";
  } finally {
    buscandoRelatorios = false;
  }

  relatoriosCarregados = true; // mesmo com erro: evita tentar de novo a cada redesenho
  emit();
}

// Verifica se o plantão está encerrado

export function isShiftClosed(): boolean {
  return state.shiftClosed;
}

// Equipe (somente a chefe)

export function setTeamPage(page: number): void {
  state.teamPage = Math.max(1, Math.floor(page));
  emit();
}

export interface NewNurse {
  name: string;
  coren: string;
  uf: string;
  email: string;
  ward: string; // nome da ala
}

export type NewNurseResult =
  | { ok: true; name: string; coren: string; password: string }
  | { ok: false; error: string };

// Cadastra na API. A senha provisória só vem nesta resposta: quem chama mostra na tela.
export async function createNurse(data: NewNurse): Promise<NewNurseResult> {
  if (!isChief()) return { ok: false, error: "Só a chefe pode cadastrar." };

  const ala = alasRef.find((a) => a.nome === data.ward);
  if (!ala) return { ok: false, error: "Escolha a ala de lotação." };

  try {
    const criado = await api<{
      nome: string;
      coren: string;
      senha_provisoria: string;
    }>("/enfermeiros", {
      method: "POST",
      body: {
        nome: data.name,
        coren: data.coren,
        uf: data.uf,
        email: data.email,
        ala_id: ala.id,
      },
    });
    await recarregar();
    return {
      ok: true,
      name: criado.nome,
      coren: criado.coren,
      password: criado.senha_provisoria,
    };
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      logout();
      return { ok: false, error: "Sessão expirada. Entre de novo." };
    }
    return {
      ok: false,
      error:
        erro instanceof ApiError
          ? erro.message
          : "Erro de conexão. Tente novamente.",
    };
  }
}

// "Exclui" na API (desativa: perde o acesso e os leitos dele ficam sem enfermeiro)
export function removeNurse(id: string): Promise<boolean> {
  if (!isChief()) return Promise.resolve(false);
  return executar(() => api(`/enfermeiros/${id}`, { method: "DELETE" }));
}

// Troca o enfermeiro responsável por um paciente (só a chefe)
export function assignNurse(patientId: string, name: string): Promise<boolean> {
  if (!isChief()) return Promise.resolve(false);

  // "" = deixar o leito sem enfermeiro
  const enfermeiro = state.staff.find((e) => e.nome === name);
  if (name && !enfermeiro) return Promise.resolve(false);

  return executar(() =>
    api(`/pacientes/${patientId}`, {
      method: "PATCH",
      body: { enfermeiro_id: enfermeiro?.id ?? null },
    }),
  );
}
// Atualização automática (polling)

const INTERVALO = 30_000; // cuidados e plantão: a cada 30 s
const LIMPAR_HISTORICO_A_CADA = 4; // históricos guardados: refeitos a cada 2 min

let atualizacao: number | undefined;
let voltas = 0;
let redesenhoPendente = false;

// "Foto" do que aparece na tela, para só redesenhar quando algo mudou
const assinatura = (): string =>
  JSON.stringify([
    state.shift.startISO,
    state.shiftClosed,
    state.notice,
    state.wards,
    state.staff,
    state.patients,
    state.cares,
  ]);

function redesenharSePuder(): void {
  // Modal aberto: espera fechar, para não apagar o que está sendo digitado
  if (document.querySelector(".overlay")) {
    redesenhoPendente = true;
    return;
  }
  redesenhoPendente = false;
  emit();
}

async function atualizarDados(): Promise<void> {
  if (redesenhoPendente) redesenharSePuder();

  // Só com alguém logado, aba visível e nenhuma carga em andamento
  if (!state.user || !getToken() || document.hidden || carregando > 0) return;

  voltas++;
  if (voltas % LIMPAR_HISTORICO_A_CADA === 0) {
    historicosCarregados.clear();
    relatoriosCarregados = false; // na próxima visita à página Relatórios, busca de novo
  }
  const antes = assinatura();
  carregando++;

  try {
    await carregarDados();
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 401) {
      logout(); // sessão vencida: volta ao login
      return;
    }
    // Falha de rede: fica quieto e tenta de novo na próxima volta
    console.warn("atualização automática falhou", erro);
    return;
  } finally {
    carregando--;
  }

  if (!state.user) return; // saiu durante a carga
  if (assinatura() !== antes) redesenharSePuder();
}

// Sessão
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

  if (atualizacao === undefined) {
    atualizacao = window.setInterval(() => void atualizarDados(), INTERVALO);

    // Voltou para a aba: atualiza na hora, sem esperar a próxima volta
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) void atualizarDados();
    });
  }
}
