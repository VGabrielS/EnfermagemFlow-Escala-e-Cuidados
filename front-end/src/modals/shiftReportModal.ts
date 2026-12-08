import { h } from "../utils/dom.js";
import { getState, closeShift, isChief } from "../store.js";
import { buildReport, formatDate, reportsOf } from "../utils/report.js";
import { SHIFT } from "../data/mock.js";

import type { ShiftReport } from "../utils/report.js";

import { Button } from "../components/button.js";
import { ReportView } from "../components/reportView.js";
import { closeModal, openModal } from "./modal.js";

// Relatório do plantão atual

export function openShiftReportModal(): void {
  openModal({
    size: "md",

    render: () => {
      const state = getState();

      // Depois de encerrado, mostra o que foi registrado
      const saved = state.shiftClosed
        ? reportsOf(state.user?.name ?? "").find(
            (r) => r.date === SHIFT.dateIso,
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
                  onClick: () => {
                    if (isChief()) {
                      openCloseShiftConfirmModal();
                    } else {
                      closeShift();
                    }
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
          "O plantão de toda a equipe será encerrado. Ninguém poderá registrar ou concluir cuidados depois disso.",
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
            onClick: () => {
              closeShift();
              closeModal();
              openShiftReportModal(); // mostra o relatório salvo
            },
          }),
        ),
      ],
    }),
  });
}
