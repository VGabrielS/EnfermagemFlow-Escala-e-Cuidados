import type { AppUser } from "../types/user.js";
export const NOW = "01:48";

interface Shift {
  name: string;
  window: string;
  date: string;
  dateShort: string;
  dateIso: string;
}

export const SHIFT: Shift = {
  name: "Plantão noturno",
  window: "19h às 07h",
  date: "1 de dezembro",
  dateShort: "01/12",
  dateIso: "2026-12-01",
};

export const USERS: AppUser[] = [
  {
    name: "Enf. Ana Lima",
    role: "Enfermeira designada",
    coren: "123456",
    profile: "enfermeiro",
  },
  {
    name: "Enf. Marta Ribeiro",
    role: "Chefe de enfermagem",
    coren: "654321",
    profile: "chefe",
  },
  {
    name: "Enf. Carla",
    role: "Enfermeira designada",
    coren: "234567",
    profile: "enfermeiro",
  },
];

export const USER = USERS[0]!;

export const WARDS: string[] = ["Clínica médica", "Cirúrgica"];

export const STAFF: string[] = ["Enf. Ana Lima", "Enf. Carla", "Téc. Bruno"];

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

export const PATIENTS: Patient[] = [
  {
    id: "p1",
    bed: "12A",
    name: "Maria Souza",
    shortName: "M. Souza",
    age: 68,
    ward: "Clínica médica",
    nurse: "Enf. Ana Lima",
    alerts: ["Risco de queda", "Diabética"],
    summary:
      "Pneumonia comunitária, 3º dia de antibiótico. Estável, em ar ambiente. Refere dor torácica leve ao tossir.",
    meds: [
      { name: "Dipirona 1 g IV", times: ["20:00", "04:00"] },
      { name: "Levofloxacino 500 mg IV", times: ["22:00"] },
    ],
  },
  {
    id: "p2",
    bed: "12B",
    name: "João Prado",
    shortName: "J. Prado",
    age: 54,
    ward: "Clínica médica",
    nurse: "Enf. Ana Lima",
    alerts: ["Alergia a penicilina", "Glicemia instável"],
    summary:
      "Diabetes descompensado, em ajuste de insulina. Glicemias acima de 250 mg/dl nas últimas 24 h.",
    meds: [
      { name: "Insulina regular SC", times: ["22:00", "06:00"] },
      { name: "Omeprazol 40 mg VO", times: ["06:00"] },
    ],
  },
  {
    id: "p3",
    bed: "15",
    name: "Lúcia Teixeira",
    shortName: "L. Teixeira",
    age: 81,
    ward: "Clínica médica",
    nurse: "Enf. Ana Lima",
    alerts: ["Risco de lesão por pressão", "Disfagia, dieta pastosa"],
    summary:
      "Sequela de AVC, acamada. Mudança de decúbito a cada 4 h. Sem queixas no plantão.",
    meds: [
      { name: "Enoxaparina 40 mg SC", times: ["22:00"] },
      { name: "AAS 100 mg VO", times: ["08:00"] },
    ],
  },
  {
    id: "p4",
    bed: "22A",
    name: "Paula Lopes",
    shortName: "P. Lopes",
    age: 47,
    ward: "Cirúrgica",
    nurse: "Enf. Carla",
    alerts: [],
    summary: "Pós-operatório, estável.",
    meds: [{ name: "Enoxaparina 40 mg SC", times: ["02:30"] }],
  },
];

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
}

const care = (
  id: string,
  patientId: string,
  title: string,
  time: string,
  responsible: string,
  category: Category,
  done: boolean = false,
): Care => ({
  id,
  patientId,
  title,
  time,
  responsible,
  category,
  procedure: title,
  done,
  stepOneDone: done,
  priority: "normal",
});

export const CARES: Care[] = [
  care(
    "c1",
    "p1",
    "Dipirona 1 g IV",
    "20:00",
    "Enf. Ana Lima",
    "Medicação",
    true,
  ),
  care("c2", "p1", "Pressão arterial", "23:00", "Téc. Bruno", "Sinais vitais"),
  care("c3", "p1", "Curativo", "03:00", "Enf. Ana Lima", "Curativo"),
  care("c4", "p1", "Glicemia capilar", "06:00", "Téc. Bruno", "Exames"),
  care("c5", "p2", "Insulina regular", "22:00", "Enf. Carla", "Medicação"),
  care("c6", "p2", "Sinais vitais", "02:00", "Téc. Bruno", "Sinais vitais"),
  care("c7", "p2", "Omeprazol 40 mg", "06:00", "Enf. Carla", "Medicação"),
  care(
    "c8",
    "p3",
    "Mudança de decúbito",
    "20:00",
    "Téc. Bruno",
    "Mobilização",
    true,
  ),
  care(
    "c9",
    "p3",
    "Mudança de decúbito",
    "00:00",
    "Téc. Bruno",
    "Mobilização",
    true,
  ),
  care(
    "c10",
    "p3",
    "Mudança de decúbito",
    "04:00",
    "Téc. Bruno",
    "Mobilização",
  ),
  care("c11", "p4", "Enoxaparina 40 mg", "02:30", "Enf. Carla", "Medicação"),
];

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

export const HISTORY: HistoryEntry[] = [
  {
    id: "h1",
    patientId: "p1",
    type: "Cuidado concluído",
    author: "Enf. Ana Lima",
    text: "Dipirona 1 g IV",
    time: "20:00",
    date: "01/12",
    current: true,
  },
  {
    id: "h2",
    patientId: "p1",
    type: "Evolução",
    author: "Enf. Ana Lima",
    text: "Noite sem intercorrências. Afebril, SpO2 95% em ar ambiente.",
    time: "07:00",
    date: "01/12",
    current: false,
  },
  {
    id: "h3",
    patientId: "p1",
    type: "Intercorrência",
    author: "Téc. Bruno",
    text: "Dor torácica leve ao tossir, médico avisado.",
    time: "22:00",
    date: "30/11",
    current: false,
  },
];
