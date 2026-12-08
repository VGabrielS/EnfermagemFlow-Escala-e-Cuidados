import { careState } from "./care.js";
import { shiftOffset } from "./time.js";

import type { Care, Patient } from "../data/mock.js";
import type { Shift } from "../mappers.js";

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
  allWards?: boolean;
}

interface ReportSource {
  cares: Care[];
  patients: Patient[];
  now: string;
  user: { name: string; profile?: string } | null;
  shift: Shift;
}

const KEY = "ef:reports";

// Dia em que o plantão começou, no fuso de São Paulo ("2026-12-08")
export function shiftDate(shift: Shift): string {
  const inicio = new Date(shift.startISO).getTime() - 3 * 60 * 60 * 1000;
  return new Date(inicio).toISOString().slice(0, 10);
}

// Um relatório por pessoa, por plantão (diurno e noturno do mesmo dia não se misturam)
export function reportId(shift: Shift, userName: string): string {
  return `${shiftDate(shift)}-${shift.name}-${userName}`;
}

// Monta a "foto" do plantão

export function buildReport({
  cares,
  patients,
  now,
  user,
  shift,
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
          diff: shiftOffset(care.time) - shiftOffset(now),
        },
      ];
    })
    .sort((a, b) => a.diff - b.diff);

  return {
    id: reportId(shift, userName),
    date: shiftDate(shift),
    shiftName: shift.name,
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

// Todos os relatórios, do mais recente ao mais antigo

export function allReports(): ShiftReport[] {
  return loadSaved().sort(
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