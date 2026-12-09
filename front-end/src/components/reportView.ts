import { h } from "../utils/dom.js";
import { formatDate, summarize } from "../utils/report.js";

import type { ReportCare, ShiftReport } from "../utils/report.js";

// Quantas pendências aparecem abertas; o resto fica em "Ver mais"
const PENDENCIAS_VISIVEIS = 8;
// Enfermeiro: lista os leitos; acima disso (chefe), só a contagem
const LEITOS_LISTADOS = 12;

function formatDuration(total: number): string {
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  if (!hours) return `${minutes} min`;
  return minutes ? `${hours} h ${minutes} min` : `${hours} h`;
}

// Etiqueta de prazo da pendência: "Atrasado 3 h 51 min", "Em 20 min", "Pendente"
function prazo(care: ReportCare, closed: boolean): { text: string; tone: string } {
  if (care.diff < 0) {
    return { text: `Atrasado ${formatDuration(-care.diff)}`, tone: "late" };
  }
  if (closed) return { text: "Pendente", tone: "pending" };
  if (care.diff <= 15) {
    return { text: care.diff ? `Em ${formatDuration(care.diff)}` : "Agora", tone: "warning" };
  }
  return { text: `Em ${formatDuration(care.diff)}`, tone: "pending" };
}

function Stat(label: string, value: string | number, tone = "") {
  return h(
    "div",
    { class: `rpt-stat${tone ? ` rpt-stat--${tone}` : ""}` },
    h("span", {}, label),
    h("strong", {}, value),
  );
}

function PendingRow(care: ReportCare, closed: boolean) {
  const { text, tone } = prazo(care, closed);

  return h(
    "li",
    { class: `rpt-row rpt-row--${tone}` },
    h("span", { class: "rpt-row__time" }, care.time),
    h("span", { class: "rpt-row__bed" }, care.bed),
    h(
      "span",
      { class: "rpt-row__info" },
      h("strong", {}, care.title),
      h("small", {}, care.responsible),
    ),
    h("span", { class: `rpt-pill rpt-pill--${tone}` }, text),
  );
}

function DoneRow(care: ReportCare) {
  return h(
    "li",
    { class: "rpt-row rpt-row--done" },
    h("span", { class: "rpt-row__time" }, care.time),
    h("span", { class: "rpt-row__bed" }, care.bed),
    h(
      "span",
      { class: "rpt-row__info" },
      h("strong", {}, care.title),
      h("small", {}, care.responsible),
    ),
    h("span", { class: "rpt-pill rpt-pill--done" }, "✓ Concluído"),
  );
}

// Lista longa: mostra as primeiras e guarda o resto em "Ver mais"
function ListaComVerMais(rows: HTMLElement[], resto: string) {
  const visiveis = rows.slice(0, PENDENCIAS_VISIVEIS);
  const ocultas = rows.slice(PENDENCIAS_VISIVEIS);

  return [
    h("ul", { class: "rpt-list" }, ...visiveis),
    ocultas.length
      ? h(
          "details",
          { class: "rpt-more" },
          h("summary", {}, `Ver mais ${ocultas.length} ${resto}`),
          h("ul", { class: "rpt-list" }, ...ocultas),
        )
      : null,
  ];
}

// Conteúdo do relatório (usado no plantão atual e no histórico)

export function ReportView(report: ShiftReport, closed: boolean) {
  const { total, done, pending, late, percent } = summarize(report);
  const open = report.cares.filter((care) => !care.done);
  const completed = report.cares.filter((care) => care.done);

  // Chefe (todas as alas) ou muitos leitos: só a contagem; senão, os leitos um a um
  const listarLeitos = !report.allWards && report.beds.length <= LEITOS_LISTADOS;

  return [
    // Cabeçalho: plantão, quem, escopo e horário
    h(
      "div",
      { class: "rpt-head" },
      h(
        "div",
        {},
        h("strong", { class: "rpt-head__shift" }, `${report.shiftName} · ${formatDate(report.date)}`),
        h(
          "span",
          { class: "rpt-head__who" },
          `${report.userName} · ${report.allWards ? "Todas as alas" : "Seus leitos"} · ${report.beds.length} ${report.beds.length === 1 ? "leito" : "leitos"}`,
        ),
      ),
      h(
        "span",
        { class: `rpt-head__status${closed ? " is-closed" : ""}` },
        closed ? `Encerrado às ${report.closedAt}` : `Parcial · ${report.closedAt}`,
      ),
    ),

    listarLeitos && report.beds.length
      ? h(
          "div",
          { class: "rpt-beds" },
          report.beds.map((bed) => h("span", { class: "rpt-bed" }, bed)),
        )
      : null,

    // Progresso e números
    h(
      "div",
      { class: "rpt-progress" },
      h("div", { class: "rpt-progress__track" }, h("div", { class: "rpt-progress__fill", style: `width:${percent}%` })),
      h("span", {}, `${percent}% executado`),
    ),

    h(
      "div",
      { class: "rpt-stats" },
      Stat("Cuidados", total),
      Stat("Concluídos", done, "done"),
      Stat("Pendentes", pending, "pending"),
      Stat("Atrasados", late, late ? "late" : ""),
    ),

        // Pendências repassadas no encerramento
    report.carriedOver
      ? h(
          "div",
          { class: "rpt-carried", role: "status" },
          `↪ ${report.carriedOver} ${report.carriedOver === 1 ? "pendência repassada" : "pendências repassadas"} ao próximo plantão`,
        )
      : null,

    // Pendências (passagem de plantão)
    open.length
      ? h(
          "section",
          {},
          h(
            "h3",
            { class: "rpt-title" },
            "Pendências para a passagem de plantão",
            h("span", { class: "rpt-title__count" }, open.length),
          ),
          ...ListaComVerMais(
            open.map((care) => PendingRow(care, closed) as HTMLElement),
            open.length - PENDENCIAS_VISIVEIS === 1 ? "pendência" : "pendências",
          ),
        )
      : h(
          "div",
          { class: "rpt-ok", role: "status" },
          h("strong", {}, "✓ Plantão concluído sem pendências"),
          h("span", {}, "Todos os cuidados foram registrados. Nada a repassar ao próximo plantão."),
        ),

    // Concluídos: fechados por padrão (abre ao clicar)
    completed.length
      ? h(
          "details",
          { class: "rpt-done" },
          h("summary", {}, `Cuidados concluídos (${completed.length})`),
          h("ul", { class: "rpt-list" }, ...completed.map(DoneRow)),
        )
      : null,
  ].filter((node): node is HTMLElement => Boolean(node));
}