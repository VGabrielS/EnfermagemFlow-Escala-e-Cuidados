import { h, plural } from "../utils/dom.js";
import { getState, isChief, loadReports, reportsLoaded } from "../store.js";
import { formatDate, summarize } from "../utils/report.js";
import type { ShiftReport } from "../utils/report.js";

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
      `${report.shiftName} · encerrado às ${report.closedAt}`,
    ),
    h("span", {}, `${done} de ${total} concluídos · ${late} atrasados`),
  );
}

export const ReportsPage = (): Node[] => {
  // busca no servidor na primeira visita; ao chegar, a página se redesenha
  if (!reportsLoaded()) void loadReports();

  // o servidor já filtra: enfermeiro recebe os dele, chefe recebe os de todos
  const reports = getState().reports;

  return [
    PageHeader(
      "Relatórios",
      `${plural(reports.length, " relatório", ` relatórios`)}`,
    ),

    h(
      "p",
      {},
      isChief()
        ? "Plantões encerrados de toda a equipe, somente para consulta."
        : "Seus plantões encerrados, somente para consulta.",
    ),

    !reportsLoaded()
      ? h("p", { class: "report-empty" }, "Carregando relatórios…")
      : reports.length
        ? h("div", { class: "history-list" }, ...reports.map(ReportCard))
        : h("p", { class: "report-empty" }, "Nenhum relatório registrado."),
  ] as Node[];
};