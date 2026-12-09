import { h, plural } from "../utils/dom.js";
import { getState, isChief, loadReports, reportsLoaded, setReportsPage } from "../store.js";
import { formatDate, summarize } from "../utils/report.js";
import type { ShiftReport } from "../utils/report.js";

import { openSavedReportModal } from "../modals/shiftReportModal.js";
import { PageHeader } from "../components/pageHeader.js";
import { Pagination, paginate } from "../components/pagination.js";

const RELATORIOS_POR_PAGINA = 10;

function irParaPagina(page: number): void {
  setReportsPage(page);
  window.scrollTo({ top: 0 });
}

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
    h("span", {}, `${done} de ${total} concluídos · ${plural(late, "atrasado", "atrasados")}`),
  );
}

export const ReportsPage = (): Node[] => {
  // busca no servidor na primeira visita; ao chegar, a página se redesenha
  if (!reportsLoaded()) void loadReports();

  // o servidor já filtra: enfermeiro recebe os dele, chefe recebe os de todos
  const { reports, reportsPage } = getState();
  const slice = paginate(reports, reportsPage, RELATORIOS_POR_PAGINA);

  const nodes: (Node | null)[] = [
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
        ? h("div", { class: "history-list" }, ...slice.items.map(ReportCard))
        : h("p", { class: "report-empty" }, "Nenhum relatório registrado."),

    Pagination({ slice, label: "relatórios", onChange: irParaPagina }),
  ];

  return nodes.filter((node): node is Node => node !== null);
};