import { h } from "../utils/dom.js";
import {
  closeShift,
  getState,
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
    size: "lg",

    render: () => {
      const state = getState();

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
                   onClick: () => openCloseShiftConfirmModal(),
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
    size: "lg",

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

function openCloseShiftConfirmModal(): void {
  closeModal();

  // Pendências que entram no relatório de quem está encerrando
  const pendentes = buildReport(getState()).cares.filter((c) => !c.done).length;

  // Fica fora do render: o modal pode ser redesenhado
  let repassar = pendentes > 0;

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

        // Opção de repassar: só aparece quando há pendências
        ...(pendentes > 0
          ? [
              h(
                "label",
                { class: "carry-option" },
                h("input", {
                  type: "checkbox",
                  checked: repassar,
                  onChange: (event: Event) => {
                    repassar = (event.target as HTMLInputElement).checked;
                  },
                }),
                h(
                  "span",
                  {},
                  h(
                    "strong",
                    {},
                    `Repassar ${pendentes} ${pendentes === 1 ? "pendência" : "pendências"} para o próximo plantão`,
                  ),
                  h(
                    "small",
                    {},
                    "Elas aparecem para a próxima equipe no início do plantão, marcadas como repassadas, com o horário original. O relatório guarda tudo como estava agora.",
                  ),
                ),
              ),
            ]
          : []),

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

              if (!(await closeShift(repassar))) {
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