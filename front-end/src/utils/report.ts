import { careState } from "./care.js";
import { SHIFT, USER } from "../data/mock.js";

import type { Care, Patient } from "../data/mock.js";

// Tipos

export interface ReportCare {
  time: string;
  bed: string;
  title: string;
  responsible: string;
  done: boolean;
  // minutos em relação ao horário do relatório (negativo = atrasado)
  diff: number;
}

export interface ShiftReport {
  id: string;
  date: string; // "2026-12-01"
  shiftName: string;
  userName: string;
  closedAt: string;
  beds: string[];
  cares: ReportCare[];
  example?: boolean;
  allWards?: boolean;
}

interface ReportSource {
  cares: Care[];
  patients: Patient[];
  now: string;
  user: { name: string; profile?: string } | null;
}

const KEY = "ef:reports";
const SHIFT_START = "19:00";

// Tempo

function shiftMinutes(time: string): number {
  const toMinutes = (value: string): number => {
    const [hours = 0, minutes = 0] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };

  return (toMinutes(time) - toMinutes(SHIFT_START) + 1440) % 1440;
}

// Monta a "foto" do plantão

export function buildReport({
  cares,
  patients,
  now,
  user,
}: ReportSource): ShiftReport {
  const userName = user?.name ?? "Profissional não identificado";

  const allWards = user?.profile === "chefe";

  const myPatients = allWards
    ? patients
    : patients.filter(
        (p) => p.nurse.trim().toLowerCase() === userName.trim().toLowerCase(),
      );

  const reportCares = cares
    .flatMap((care) => {
      const patient = myPatients.find((p) => p.id === care.patientId);
      if (!patient) return [];

      return [
        {
          time: care.time,
          bed: patient.bed,
          title: care.title,
          responsible: care.responsible,
          done: careState(care, now) === "done",
          diff: shiftMinutes(care.time) - shiftMinutes(now),
        },
      ];
    })
    .sort((a, b) => a.diff - b.diff);

  return {
    id: `${SHIFT.dateIso}-${userName}`,
    date: SHIFT.dateIso,
    shiftName: SHIFT.name,
    userName,
    allWards,
    closedAt: now,
    beds: myPatients
      .map((p) => p.bed)
      .sort((a, b) => a.localeCompare(b, "pt-BR", { numeric: true })),
    cares: reportCares,
  };
}

// Armazenamento (só cria e lê: não existe editar)

function loadSaved(): ShiftReport[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as ShiftReport[];
  } catch {
    return [];
  }
}

export function saveReport(report: ShiftReport): void {
  const saved = loadSaved();

  // Um relatório já registrado nunca é sobrescrito
  if (saved.some((item) => item.id === report.id)) return;

  try {
    localStorage.setItem(KEY, JSON.stringify([...saved, report]));
  } catch {
    // armazenamento indisponível
  }
}

// Exemplos fictícios para demonstração (apague quando não precisar)

const example = (date: string, done: boolean): ShiftReport => ({
  id: `exemplo-${date}`,
  date,
  shiftName: "Plantão noturno",
  userName: USER.name,
  closedAt: "06:55",
  beds: ["12A", "15"],
  example: true,
  cares: [
    {
      time: "22:00",
      bed: "12A",
      title: "Levofloxacino 500 mg",
      responsible: USER.name,
      done: true,
      diff: -535,
    },
    {
      time: "06:00",
      bed: "15",
      title: "Mudança de decúbito",
      responsible: "Téc. Bruno",
      done,
      diff: -55,
    },
  ],
});

const EXAMPLES = [example("2026-11-29", true), example("2026-11-27", false)];

// Todos os relatórios, do mais recente ao mais antigo

export function allReports(): ShiftReport[] {
  return [...loadSaved(), ...EXAMPLES].sort(
    (a, b) =>
      b.date.localeCompare(a.date) || a.userName.localeCompare(b.userName),
  );
}

// Relatórios de um profissional

export function reportsOf(userName: string): ShiftReport[] {
  return allReports().filter((report) => report.userName === userName);
}

export function formatDate(date: string): string {
  return new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export function summarize(report: ShiftReport) {
  const total = report.cares.length;
  const done = report.cares.filter((care) => care.done).length;

  return {
    total,
    done,
    pending: total - done,
    late: report.cares.filter((care) => !care.done && care.diff < 0).length,
    percent: total ? Math.round((done / total) * 100) : 0,
  };
}
