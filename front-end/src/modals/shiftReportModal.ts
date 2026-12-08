import { h } from "../utils/dom.js";
import {
  closeShift,
  getState,
  isChief,
  loadReports,
  reportsLoaded,
} from "../store.js";
import { buildReport, formatDate, shiftDate } from "../utils/report.js";

import type { ShiftReport } from "../utils/report.js";

import { Button } from "../components/button.js";
import { ReportView } from "../components/reportView.js";
import { closeModal, openModal } from "./modal.js";

// Relatório do plantão atual

export function openShiftReportModal(): void {
  // plantão já encerrado: busca o relatório gravado (o modal se redesenha ao chegar)
  if (getState().shiftClosed && !reportsLoaded()) void loadReports();
  openModal({
    size: "md",

    render: () => {
      const state = getState();

      // Depois de encerrado, mostra o que foi registrado
      // Depois de encerrado, mostra o relatório gravado no servidor
      const saved = state.shiftClosed
        ? state.reports.find(
            (r) =>
              r.date === shiftDate(state.shift) &&
              r.shiftName === state.shift.name &&
              r.userName === state.user?.name,
          )
        : undefined;

      return {
        title: "Relatório final de turno",

        content: [
          ...ReportView(saved ?? buildReport(state), state.shiftClosed),

          h(
            "div",
            { class: "report-actions" },
            Button({
              label: "Fechar",
              variant: "outline",
              onClick: closeModal,
            }),
            state.shiftClosed
              ? h("span", { class: "report-finished" }, "Plantão encerrado")
              : Button({
                  label: "✓ Encerrar plantão",
                  variant: "primary",
                  onClick: async (event: Event) => {
                    if (isChief()) {
                      openCloseShiftConfirmModal();
                      return;
                    }

                    const botao = event.currentTarget as HTMLButtonElement;
                    botao.disabled = true;
                    if (!(await closeShift())) botao.disabled = false;
                  },
                }),
          ),
        ],
      };
    },
  });
}

// Relatório antigo: somente consulta

export function openSavedReportModal(report: ShiftReport): void {
  openModal({
    size: "md",

    render: () => ({
      title: `Relatório de ${formatDate(report.date)}`,

      content: [
        ...ReportView(report, true),

        h(
          "div",
          { class: "report-actions" },
          Button({ label: "Fechar", variant: "outline", onClick: closeModal }),
        ),
      ],
    }),
  });
}

// Confirmação de encerramento (somente a chefe)

function openCloseShiftConfirmModal(): void {
  closeModal();

  openModal({
    size: "md",

    render: () => ({
      title: "Encerrar plantão",

      content: [
        h(
          "p",
          {},
          "O seu plantão será encerrado. Depois disso você não poderá registrar nem concluir cuidados neste plantão. Cada enfermeiro encerra o próprio plantão.",
        ),

        h(
          "div",
          { class: "report-actions" },

          Button({
            label: "Cancelar",
            variant: "outline",
            onClick: () => {
              closeModal();
              openShiftReportModal(); // volta ao relatório
            },
          }),

          Button({
            label: "✓ Encerrar",
            variant: "primary",
            onClick: async (event: Event) => {
              const botao = event.currentTarget as HTMLButtonElement;
              botao.disabled = true;

              if (!(await closeShift())) {
                botao.disabled = false; // deu erro: continua na confirmação
                return;
              }

              closeModal();
              openShiftReportModal(); // mostra o relatório já encerrado
            },
          }),
        ),
      ],
    }),
  });
}
