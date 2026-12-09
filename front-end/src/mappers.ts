import { CATEGORIES, RECORD_TYPES } from "./data/mock.js";
import type { Care, Category, HistoryEntry, Patient } from "./data/mock.js";
import { shiftOffset } from "./utils/time.js";
import type { ShiftReport } from "./utils/report.js";

export interface Ref {
  id: string;
  nome: string;
}

export interface EnfermeiroAPI extends Ref {
  coren: string;
  cargo: "enfermeiro" | "chefe";
}

export interface TarefaAPI {
  id: string;
  tarefa: string;
  categoria: string;
  prioridade: "normal" | "alta";
  procedimento: string | null;
  horario_limite: string | null;
  status: "pendente" | "concluida" | "cancelada";
  material_confirmado: boolean;
  concluida_em: string | null;
  concluida_por: Ref | null;
  repassada_de: string | null;
  paciente: Ref;
  enfermeiro: Ref | null;
}

export interface PacienteAPI {
  id: string;
  nome: string;
  idade: number | null;
  quadro_clinico: string | null;
  pontos_atencao: string[];
  leito: { id: string; codigo: string } | null;
  ala: Ref | null;
  enfermeiro: Ref | null;
  medicacoes: { id: string; nome: string; horarios: string[] }[];
}

export interface RegistroAPI {
  id: string;
  tipo: string;
  texto: string;
  autor: Ref | null;
  created_at: string;
}

export interface PlantaoAPI {
  id: string;
  data: string; // "2026-12-07"
  turno: "diurno" | "noturno";
  ala: string;
  inicio: string;
  fim: string;
  iniciado_em: string | null;
  encerrado_em: string | null;
}

const TZ = "America/Sao_Paulo";

// Criado uma vez só, fora das funções
const formatadorPartes = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23", // horas de 00 a 23 (sem isso, a meia-noite pode virar "24")
});

// Separa a data em pedaços: ano, mês, dia, hora e minuto (já no fuso de São Paulo)
export function partesSP(data: Date) {
  const p: Record<string, string> = {};

  for (const parte of formatadorPartes.formatToParts(data)) {
    p[parte.type] = parte.value;
  }

  return {
    year: p.year,
    month: p.month,
    day: p.day,
    hour: Number(p.hour),
    minute: p.minute,
  };
}

// "2026-12-07T22:00:00.000Z" -> "19:00"
export const hhmm = (valor: string | Date): string => {
  const p = partesSP(new Date(valor));
  return `${String(p.hour).padStart(2, "0")}:${p.minute}`;
};

// "2026-12-08T02:30:00.000Z" -> "07/12"
export const ddmm = (valor: string | Date): string => {
  const p = partesSP(new Date(valor));
  return `${p.day}/${p.month}`;
};

// Plantão

export interface Shift {
  name: string;
  window: string;
  date: string;
  dateShort: string;
  startHour: number;
  startISO: string;
  endISO: string;
}

// O Brasil não tem horário de verão desde 2019, então o fuso é fixo.
const OFFSET = "-03:00";

const dataPorExtenso = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TZ,
  day: "numeric",
  month: "long",
});

// turno + data ("2026-12-07") -> dados do plantão
function montarPlantao(turno: "diurno" | "noturno", data: string): Shift {
  const diurno = turno === "diurno";
  const startHour = diurno ? 7 : 19;

  const inicio = new Date(
    `${data}T${String(startHour).padStart(2, "0")}:00:00${OFFSET}`,
  );
  const fim = new Date(inicio.getTime() + 12 * 60 * 60 * 1000);

  // Meio-dia evita que o fuso "vire o dia" ao formatar a data
  const referencia = new Date(`${data}T12:00:00${OFFSET}`);

  return {
    name: diurno ? "Plantão diurno" : "Plantão noturno",
    window: diurno ? "07h às 19h" : "19h às 07h",
    date: dataPorExtenso.format(referencia),
    dateShort: ddmm(referencia),
    startHour,
    startISO: inicio.toISOString(),
    endISO: fim.toISOString(),
  };
}

// Plantão vindo da API: usa o início e o fim oficiais
export function shiftFromPlantao(plantao: PlantaoAPI): Shift {
  return {
    ...montarPlantao(plantao.turno, plantao.data),
    startISO: plantao.inicio,
    endISO: plantao.fim,
  };
}

// Sem escala: calcula o plantão pelo relógio.
// Diurno 07h-19h; antes das 07h ainda vale o noturno que começou ontem.
export function shiftFromClock(agora: Date): Shift {
  const p = partesSP(agora);
  const turno = p.hour >= 7 && p.hour < 19 ? "diurno" : "noturno";

  let data = `${p.year}-${p.month}-${p.day}`;

  if (p.hour < 7) {
    const ontem = partesSP(
      new Date(
        new Date(`${data}T12:00:00${OFFSET}`).getTime() - 24 * 60 * 60 * 1000,
      ),
    );
    data = `${ontem.year}-${ontem.month}-${ontem.day}`;
  }

  return montarPlantao(turno, data);
}

// "22:30" dentro do plantão -> data/hora completa (para enviar como horario_limite)
export function timeToISO(time: string, shift: Shift): string {
  const minutos = shiftOffset(time); // minutos desde o início do plantão
  return new Date(
    new Date(shift.startISO).getTime() + minutos * 60_000,
  ).toISOString();
}

// Categorias: rótulo do front <-> valor da API (mesma ordem de CATEGORIES)

const CATEGORIAS_API = [
  "medicacao",
  "sinais_vitais",
  "curativo",
  "mobilizacao",
  "exames",
  "outros",
];

export const categoryToApi = (rotulo: string): string =>
  CATEGORIAS_API[(CATEGORIES as readonly string[]).indexOf(rotulo)] ?? "outros";

export const categoryFromApi = (valor: string): Category =>
  CATEGORIES[CATEGORIAS_API.indexOf(valor)] ?? "Outros";

// Tipos de registro: rótulo do front <-> valor da API

const TIPOS_REGISTRO_API = ["evolucao", "intercorrencia", "observacao"];

export const recordTypeToApi = (rotulo: string): string =>
  TIPOS_REGISTRO_API[(RECORD_TYPES as readonly string[]).indexOf(rotulo)] ??
  "observacao";

const TIPOS_REGISTRO_ROTULO: Record<string, string> = {
  evolucao: "Evolução",
  intercorrencia: "Intercorrência",
  observacao: "Observação",
  cuidado_concluido: "Cuidado concluído",
};

export const recordTypeFromApi = (valor: string): string =>
  TIPOS_REGISTRO_ROTULO[valor] ?? valor;

// Conversões: formato da API -> formato que as telas usam

// "Maria Souza" -> "M. Souza"
const nomeCurto = (nome: string): string => {
  const partes = nome.trim().split(/\s+/);
  return partes.length < 2
    ? nome
    : `${partes[0][0]}. ${partes[partes.length - 1]}`;
};

export function toPatient(p: PacienteAPI): Patient {
  return {
    id: p.id,
    bed: p.leito?.codigo ?? "—",
    name: p.nome,
    shortName: nomeCurto(p.nome),
    age: p.idade,
    ward: p.ala?.nome ?? "Sem ala",
    nurse: p.enfermeiro?.nome ?? "Sem responsável",
    alerts: p.pontos_atencao,
    summary: p.quadro_clinico ?? "Sem resumo clínico.",
    meds: p.medicacoes.map((m) => ({ name: m.nome, times: m.horarios })),
  };
}

export function toCare(t: TarefaAPI): Care {
  return {
    id: t.id,
    patientId: t.paciente.id,
    title: t.tarefa,
    time: t.horario_limite ? hhmm(t.horario_limite) : "00:00",
    responsible: t.enfermeiro?.nome ?? "Sem responsável",
    category: categoryFromApi(t.categoria),
    procedure: t.procedimento ?? t.tarefa,
    done: t.status === "concluida",
    stepOneDone: t.material_confirmado,
    priority: t.prioridade === "alta" ? "high" : "normal",
    completedAt: t.concluida_em ? hhmm(t.concluida_em) : null,
    completedBy: t.concluida_por?.nome ?? null,
    carriedFrom: t.repassada_de
      ? `${hhmm(t.repassada_de)} · ${ddmm(t.repassada_de)}`
      : null,
  };
}

export function toHistory(
  r: RegistroAPI,
  patientId: string,
  shift: Shift,
): HistoryEntry {
  const quando = new Date(r.created_at).getTime();

  return {
    id: r.id,
    patientId,
    type: recordTypeFromApi(r.tipo),
    author: r.autor?.nome ?? "—",
    text: r.texto,
    time: hhmm(r.created_at),
    date: ddmm(r.created_at),
    current:
      quando >= new Date(shift.startISO).getTime() &&
      quando < new Date(shift.endISO).getTime(),
  };
}

// GET /relatorios (gravados no servidor ao encerrar o plantão)
export interface RelatorioAPI {
  id: string;
  data: string; // "2026-12-08"
  turno: "diurno" | "noturno";
  ala: string;
  enfermeiro: Ref;
  todas_alas: boolean;
  encerrado_em: string;
  leitos: string[];
  cuidados: {
    horario: string;
    leito: string | null;
    tarefa: string;
    responsavel: string;
    concluida: boolean;
    diferenca_min: number;
  }[];
  repassadas?: number;
}

export function toReport(r: RelatorioAPI): ShiftReport {
  return {
    id: r.id,
    date: r.data,
    shiftName: r.turno === "diurno" ? "Plantão diurno" : "Plantão noturno",
    userName: r.enfermeiro.nome,
    closedAt: hhmm(r.encerrado_em),
    beds: r.leitos,
    allWards: r.todas_alas,
    carriedOver: r.repassadas ?? 0,
    cares: r.cuidados.map((c) => ({
      time: c.horario,
      bed: c.leito ?? "—",
      title: c.tarefa,
      responsible: c.responsavel,
      done: c.concluida,
      diff: c.diferenca_min,
    })),
  };
}
