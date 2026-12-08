import { h, plural } from "../utils/dom.js";
import { getState, isChief } from "../store.js";
import {
  allReports,
  formatDate,
  reportsOf,
  ShiftReport,
  summarize,
} from "../utils/report.js";

import { openSavedReportModal } from "../modals/shiftReportModal.js";
import { PageHeader } from "../components/pageHeader.js";

function ReportCard(report: ShiftReport) {
  const { total, done, late } = summarize(report);

  return h(
    "button",
    {
      type: "button",
      class: "history-card",
      onClick: () => openSavedReportModal(report),
    },
    h("strong", {}, formatDate(report.date)),
    h("span", {}, report.userName),
    h(
      "span",
      {},
      `${report.shiftName} · encerrado às ${report.closedAt}${report.example ? " · exemplo" : ""}`,
    ),
    h("span", {}, `${done} de ${total} concluídos · ${late} atrasados`),
  );
}

export const ReportsPage = (): Node[] => {
  const reports = isChief()
    ? allReports()
    : reportsOf(getState().user?.name ?? "");

  return [
    PageHeader(
      "Relatórios",
      `${plural(reports.length, " relatório", ` relatórios`)}`,
    ),

    h("p", {}, "Plantões encerrados, somente para consulta."),

    reports.length
      ? h("div", { class: "history-list" }, ...reports.map(ReportCard))
      : h("p", { class: "report-empty" }, "Nenhum relatório registrado."),
  ] as Node[];
};
