import { h } from "../utils/dom.js";
import { careState, dueLabel } from "../utils/care.js";
import type { Care } from "../data/mock.js";

// Tipos

interface CareRowProps {
  now: string;
  compact?: boolean;
  onOpen?: (care: Care) => void;
}

// Componente

export function CareRow(
  care: Care,
  { now, compact = false, onOpen }: CareRowProps,
): HTMLDivElement {
  const state = careState(care, now);

  // Atrasado e atenção mostram o prazo junto do responsável
  const status =
    state === "late"
      ? `Atrasado · ${care.responsible}`
      : state === "warning"
        ? `Atenção: ${dueLabel(care, now)} · ${care.responsible}`
        : care.responsible;

  // Veio do plantão anterior: avisa antes
  const meta =
    care.carriedFrom && state !== "done" ? `↪ Repassada · ${status}` : status;
  const checkClass = `check check--${state}${compact ? " check--sm" : ""}`;

  const check = onOpen
    ? h("button", {
        type: "button",
        class: checkClass,
        disabled: state === "done",
        "aria-label":
          state === "done"
            ? `${care.title} concluído`
            : `Concluir ${care.title}`,
        onClick: () => onOpen(care),
      })
    : h("span", {
        class: checkClass,
        "aria-hidden": "true",
      });

  return h(
    "div",
    {
      class: `care-row care-row--${state}${
        compact ? " care-row--compact" : ""
      }`,
    },

    h("span", { class: "care-row__time" }, care.time),

    h(
      "div",
      { class: "care-row__text" },

      h("span", { class: "care-row__title" }, care.title),

      h("span", { class: "care-row__meta" }, meta),
    ),

    check,
  ) as HTMLDivElement;
}
