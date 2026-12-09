import { h } from "../utils/dom.js";
import { summarize } from "../utils/report.js";

import type { ReportCare, ShiftReport } from "../utils/report.js";

function formatDuration(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min`;
}

function message(care: ReportCare, closed: boolean): string {
  if (care.diff < 0) {
    const late = `Atrasado há ${formatDuration(-care.diff)}`;
    return closed ? `${late} no encerramento` : late;
  }

  if (closed) return "Pendente no encerramento";

  return care.diff ? `Em ${formatDuration(care.diff)}` : "Agora";
}

function Stat(label: string, value: string | number, late = false) {
  return h(
    "div",
    { class: late ? "report-stat report-stat--late" : "report-stat" },
    h("span", {}, label),
    h("strong", {}, value),
  );
}

function PendingItem(care: ReportCare, closed: boolean) {
  return h(
    "li",
    { class: care.diff < 0 ? "report-item report-item--late" : "report-item" },
    h("span", { class: "report-item__time" }, care.time),
    h("strong", { class: "report-item__bed" }, care.bed),
    h(
      "div",
      { class: "report-item__info" },
      h("span", {}, care.title),
      h("small", {}, message(care, closed)),
      h(
        "span",
        { class: "report-item__responsible" },
        `Responsável: ${care.responsible}`,
      ),
    ),
  );
}

function DoneItem(care: ReportCare) {
  return h(
    "li",
    { class: "report-done" },
    h("span", { class: "report-done__time" }, care.time),
    h("strong", {}, care.bed),
    h("span", {}, care.title),
    h("small", {}, care.responsible),
  );
}

// Conteúdo do relatório (usado no plantão atual e no histórico)

export function ReportView(report: ShiftReport, closed: boolean) {
  const { total, done, pending, late, percent } = summarize(report);
  const open = report.cares.filter((care) => !care.done);
  const completed = report.cares.filter((care) => care.done);

  return [
    h(
      "p",
      { class: "report-subtitle" },
      `${report.allWards ? "Todas as alas" : `Leitos de ${report.userName}`} · ${report.beds.join(", ") || "nenhum"}`,
    ),
    // horário de encerramento: só existe em relatório já fechado
    ...(closed && report.closedAt
      ? [
          h(
            "p",
            { class: "report-closed" },
            `${report.shiftName} · encerrado às ${report.closedAt}`,
          ),
        ]
      : []),

    h(
      "div",
      { class: "report-stats" },
      h("h3", { class: "title-relatorio" }, "Cuidados do plantão:"),
      h(
        "div",
        { class: "stats-container" },
        Stat("Total", total),
        Stat("Concluídos", done),
        Stat("Pendentes", pending),
        Stat("Atrasados", late, true),
        Stat("Execução", `${percent}%`),
      ),
    ),

    h("h3", { class: "report-title" }, "Pendências para a passagem de plantão"),

    open.length
      ? h(
          "ul",
          { class: "report-list" },
          ...open.map((care) => PendingItem(care, closed)),
        )
      : h("p", { class: "report-empty" }, "Nenhuma pendência."),
    // concluídos: só no relatório da chefe
    ...(report.allWards
      ? [
          h(
            "h3",
            { class: "report-title" },
            `Cuidados concluídos (${completed.length})`,
          ),
          completed.length
            ? h("ul", { class: "report-list" }, ...completed.map(DoneItem))
            : h("p", { class: "report-empty" }, "Nenhum cuidado concluído."),
        ]
      : []),
  ];
}
