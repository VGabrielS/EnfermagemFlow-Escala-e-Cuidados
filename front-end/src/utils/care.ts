import { formatDuration, minutesUntil, shiftOffset } from "./time.js";
import type { Care } from "../data/mock.js";

export interface Medication {
  times: string[];
}

export interface Patient {
  meds: Medication[];
}

// 4 estados do monitoramento: concluído, no prazo, atenção e atrasado
export type CareState = "done" | "pending" | "warning" | "late";
export type CareVisual = CareState;
export type FilterValue = "all" | CareState;

export interface Filter {
  value: FilterValue;
  label: string;
  dot?: CareState; // bolinha de cor do estado (Todos não tem)
  empty: string; // mensagem quando nenhum leito tem cuidado nesse estado
  match: (state: CareState) => boolean;
}

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

// Regras do monitoramento (iguais para todas as alas)
export const ATENCAO_MIN = 15; // faltando 15 min ou menos: atenção
export const TOLERANCIA_MIN = 15; // passou do horário há mais de 15 min: atrasado

export const careState = (care: Care, now: string): CareState => {
  if (care.done) return "done";

  const faltam = minutesUntil(care.time, now); // negativo = já passou do horário
  if (faltam < -TOLERANCIA_MIN) return "late";
  if (faltam <= ATENCAO_MIN) return "warning";
  return "pending";
};

export const careVisual = (care: Care, now: string): CareVisual =>
  careState(care, now);


// Texto curto do prazo: "em 40 min", "no horário", "passou há 5 min", "atrasado há 30 min"
export function dueLabel(care: Care, now: string): string {
  const faltam = minutesUntil(care.time, now);
  const state = careState(care, now);

  if (state === "late") return `atrasado há ${formatDuration(-faltam)}`;
  if (faltam > 0) return `em ${formatDuration(faltam)}`;
  if (faltam === 0) return "no horário";
  return `passou há ${formatDuration(-faltam)}`;
}

// Filtro da tela inicial = os 4 estados do monitoramento (+ Todos)
export const FILTERS: readonly Filter[] = [
  {
    value: "all",
    label: "Todos",
    empty: "Nenhum leito para mostrar.",
    match: () => true,
  },
  {
    value: "pending",
    label: "No prazo",
    dot: "pending",
    empty: "Nenhum leito com cuidados no prazo.",
    match: (state) => state === "pending",
  },
  {
    value: "warning",
    label: "Atenção",
    dot: "warning",
    empty: "Nenhum leito com cuidados em atenção.",
    match: (state) => state === "warning",
  },
  {
    value: "late",
    label: "Atrasados",
    dot: "late",
    empty: "Nenhum leito com cuidados atrasados.",
    match: (state) => state === "late",
  },
  {
    value: "done",
    label: "Concluídos",
    dot: "done",
    empty: "Nenhum leito com cuidados concluídos.",
    match: (state) => state === "done",
  },
];

// Com um filtro escolhido (Pendentes, Atrasados, Concluídos), só ficam os leitos
// que têm pelo menos um cuidado nesse estado. "Todos" mostra todos os leitos.
export function patientsMatchingFilter<P extends { id: string }>(
  patients: readonly P[],
  cares: readonly Care[],
  now: string,
  filter: string,
): P[] {
  const selected = FILTERS.find((item) => item.value === filter);
  if (!selected || selected.value === "all") return [...patients];

  return patients.filter((patient) =>
    cares.some(
      (care) =>
        care.patientId === patient.id && selected.match(careState(care, now)),
    ),
  );
}

// Mensagem para quando nenhum leito tem cuidado no filtro escolhido
export function emptyFilterMessage(filter: string): string {
  return (
    FILTERS.find((item) => item.value === filter)?.empty ??
    "Nenhum leito para mostrar."
  );
}

export const byTime = (a: Care, b: Care): number =>
  shiftOffset(a.time) - shiftOffset(b.time);

export const caresOf = (
  cares: readonly Care[],
  patientId: Care["patientId"],
): Care[] => cares.filter((c) => c.patientId === patientId).sort(byTime);

export const hasLate = (cares: readonly Care[], now: string): boolean =>
  cares.some((c) => careState(c, now) === "late");

export const progressOf = (cares: readonly Care[]): Progress => {
  const done = cares.filter((c) => c.done).length;
  return {
    done,
    total: cares.length,
    percent: cares.length ? Math.round((done / cares.length) * 100) : 0,
  };
};

export const nextDose = (patient: Patient, now: string): string | null => {
  const upcoming = patient.meds
    .flatMap((med) => med.times)
    .filter((time) => shiftOffset(time) > shiftOffset(now))
    .sort((a, b) => shiftOffset(a) - shiftOffset(b));
  return upcoming[0] ?? null;
};

export const patientInfo = (patient: {
  age: number | null;
  ward: string;
}): string =>
  patient.age === null ? patient.ward : `${patient.age} anos · ${patient.ward}`;
