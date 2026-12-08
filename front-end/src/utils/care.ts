import { shiftOffset } from "./time.js";
import type { Care } from "../data/mock.js";

export interface Medication {
  times: string[];
}

export interface Patient {
  meds: Medication[];
}

export type CareState = "done" | "late" | "pending";
export type CareVisual = CareState | "medication";
export type FilterValue = "all" | "pending" | "late" | "done";

export interface Filter {
  value: FilterValue;
  label: string;
  match: (state: CareState) => boolean;
}

export interface Progress {
  done: number;
  total: number;
  percent: number;
}

export const careState = (care: Care, now: string): CareState => {
  if (care.done) return "done";
  return shiftOffset(care.time) < shiftOffset(now) ? "late" : "pending";
};

export const careVisual = (care: Care, now: string): CareVisual => {
  const state = careState(care, now);
  return state === "pending" && care.category === "Medicação"
    ? "medication"
    : state;
};

export const FILTERS: readonly Filter[] = [
  { value: "all", label: "Todos", match: () => true },
  { value: "pending", label: "Pendentes", match: (state) => state !== "done" },
  { value: "late", label: "Atrasados", match: (state) => state === "late" },
  { value: "done", label: "Concluídos", match: (state) => state === "done" },
];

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