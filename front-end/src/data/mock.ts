// Tipos do domínio e listas fixas da interface.
// Os dados (pacientes, cuidados, histórico, equipe) vêm da API.

export const CATEGORIES = [
  "Medicação",
  "Sinais vitais",
  "Curativo",
  "Mobilização",
  "Exames",
  "Outros",
] as const;

export type Category = (typeof CATEGORIES)[number];

export const RECORD_TYPES = [
  "Evolução",
  "Intercorrência",
  "Observação",
] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

// Pacientes

interface Medication {
  name: string;
  times: string[];
}

export interface Patient {
  id: string;
  bed: string;
  name: string;
  shortName: string;
  age: number | null;
  ward: string;
  nurse: string;
  alerts: string[];
  summary: string;
  meds: Medication[];
}

// Cuidados

export interface Care {
  id: string;
  patientId: string;
  title: string;
  time: string;
  responsible: string;
  category: Category;
  procedure: string;
  done: boolean;
  stepOneDone: boolean;
  priority: "normal" | "high";
  completedAt: string | null;
  completedBy: string | null;
  carriedFrom: string | null;
}

// Histórico

export interface HistoryEntry {
  id: string;
  patientId: string;
  type: string;
  author: string;
  text: string;
  time: string;
  date: string;
  current: boolean;
}
