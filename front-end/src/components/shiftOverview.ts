import { h } from "../utils/dom.js";
import {
  getScopedCares,
  getState,
  isChief,
  setFilter,
  setWard,
} from "../store.js";
import { shiftHourLabels } from "../utils/time.js";
import { FILTERS, careState, progressOf } from "../utils/care.js";

import type { Care } from "../data/mock.js";

import { Segmented } from "./segmented.js";
import { PageHeader } from "./pageHeader.js";

// Tipos

type ViewMode = "grade" | "lista";

export type FilterValue = "all" | "pending" | "completed";

interface ToolbarItem {
  value: FilterValue;
  label: string;
  count?: number;
}

interface FilterDefinition {
  value: FilterValue;
  label: string;
  match: (state: ReturnType<typeof careState>) => boolean;
}

// Progresso do plantão

function ShiftProgress(cares: Care[], now: string): HTMLElement {
  const { done, total, percent } = progressOf(cares);

  return h(
    "section",
    {
      class: "progress",
      "aria-label": "Progresso do plantão",
    },

    h("p", { class: "progress__value" }, `${percent}%`),

    h(
      "div",
      { class: "progress__body" },

      h(
        "div",
        { class: "progress__top" },

        h(
          "span",
          {},
          `${getState().shift.name} · ${done} de ${total} cuidados registrados`,
        ),

        h("span", { class: "progress__now" }, `Agora ${now}`),
      ),

      h(
        "div",
        {
          class: "progress__track",
          role: "progressbar",
          "aria-valuenow": percent,
          "aria-valuemin": 0,
          "aria-valuemax": 100,
        },

        h("div", {
          class: "progress__fill",
          style: `width:${percent}%`,
        }),
      ),

      h(
        "div",
        {
          class: "progress__hours",
          "aria-hidden": "true",
        },

        shiftHourLabels().map((label) => h("span", {}, label)),
      ),
    ),
  ) as HTMLElement;
}

// Seleção de ala

function WardSelect(): HTMLElement {
  const { wards, ward } = getState();

  return h(
    "label",
    { class: "ward-select" },

    h("span", { class: "ward-select__label" }, "Ala"),

    h(
      "select",
      {
        class: "ward-select__control",
        "aria-label": "Filtrar por ala",
        onChange: (event: Event) =>
          setWard((event.target as HTMLSelectElement).value),
      },
      h("option", { value: "", selected: !ward }, "Todas as alas"),
      wards.map((name) =>
        h("option", { value: name, selected: name === ward }, name),
      ),
    ),
  ) as HTMLElement;
}

// Barra de ferramentas

function Toolbar(cares: Care[], now: string, view: ViewMode): HTMLElement {
  const states = cares.map((care) => careState(care, now));

  const items: ToolbarItem[] = (FILTERS as FilterDefinition[]).map(
    ({ value, label, match }) => ({
      value,
      label,
      count: states.filter(match).length,
    }),
  );

  return h(
    "div",
    { class: "toolbar" },

    // Filtro de cuidados

    Segmented({
      items,
      value: getState().filter,
      label: "Filtrar cuidados",
      onChange: (value: FilterValue) => setFilter(value),
    }),

    // Filtro de ala (só a chefe, que vê todas as alas)

    isChief() && WardSelect(),

    // Modo de visualização

    Segmented({
      items: [
        { value: "grade", label: "Grade" },
        { value: "lista", label: "Lista" },
      ],

      value: view,
      label: "Modo de visualização",

      onChange: (next: ViewMode) => {
        location.hash = next === "grade" ? "#/aprazamento" : "#/leitos";
      },
    }),
  ) as HTMLElement;
}

// Visão geral do plantão

export function ShiftOverview(view: ViewMode): Node[] {
  const { now, shift, ward } = getState();
  const cares = getScopedCares();

  return [
    PageHeader(
      isChief() ? (ward ?? "Todas as alas") : "Meus leitos",
      `${shift.name}, ${shift.window} · ${shift.date}`,
    ),

    ShiftProgress(cares, now),

    Toolbar(cares, now, view),
  ];
}