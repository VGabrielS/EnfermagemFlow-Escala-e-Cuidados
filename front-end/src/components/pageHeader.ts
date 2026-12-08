import { h } from "../utils/dom.js";
import { Button } from "./button.js";
import { isChief, isShiftClosed } from "../store.js";
import { openNewCareModal } from "../modals/newCareModal.js";
import { openShiftReportModal } from "../modals/shiftReportModal.js";

// Componente

export const PageHeader = (title: string, subtitle: string): HTMLElement =>
  h(
    "header",
    { class: "page-header" },

    h(
      "div",
      {},

      h("h1", { class: "page-header__title" }, title),

      h("p", { class: "page-header__subtitle" }, subtitle),
    ),

    h(
      "div",
      { class: "controls-header" },

      Button({
        label: "Relatório final de turno",
        variant: "secondary",
        onClick: openShiftReportModal,
      }),

      // só a chefe registra cuidados, e apenas com o plantão aberto
      isChief() && !isShiftClosed()
        ? [Button({ label: "+ Registrar cuidado", onClick: openNewCareModal })]
        : [],
    ),
  ) as HTMLElement;
