import { h } from "../utils/dom.js";
import { getScopedPatients, getState, setPage } from "../store.js";
import { Pagination, paginate } from "../components/pagination.js";
import {
  FILTERS,
  careState,
  caresOf,
  emptyFilterMessage,
  hasLate,
  patientsMatchingFilter,
} from "../utils/care.js";

import type { Care, Patient } from "../data/mock.js";

import type { FilterValue } from "../components/shiftOverview.js";

import { Button } from "../components/button.js";
import { CareRow } from "../components/careRow.js";
import { ShiftOverview } from "../components/shiftOverview.js";

import { openCareModal } from "../modals/careModal.js";
import { openPatientModal } from "../modals/PatientModal.js";

// Tipos

interface BedCardProps {
  cares: Care[];
  now: string;
  filter: FilterValue;
}

// Cartão do leito

function BedCard(
  patient: Patient,
  { cares, now, filter }: BedCardProps,
): HTMLElement {
  const all = caresOf(cares, patient.id);

  const selectedFilter = FILTERS.find((item) => item.value === filter);

  const visible = all.filter(
    (care) => selectedFilter?.match(careState(care, now)) ?? false,
  );

  return h(
    "section",
    { class: "bed-card" },

    h(
      "header",
      { class: "bed-card__head" },

      h(
        "div",
        { class: "bed-card__id" },

        "Leito",

        h(
          "div",
          {},

          h(
            "p",
            {
              class: `bed-card__number${hasLate(all, now) ? " is-late" : ""}`,
            },
            patient.bed,
          ),

          h("p", { class: "bed-card__patient" }, patient.shortName),
        ),
      ),

      Button({
        label: "Ficha",
        variant: "ghost",
        onClick: () => openPatientModal(patient.id),
      }),
    ),

    visible.map((care) =>
      CareRow(care, {
        now,
        onOpen: (target) => openCareModal(target.id),
      }),
    ),
  ) as HTMLElement;
}

// Lista de leitos

function BedList(patients: Patient[]): HTMLElement {
  const { cares, now, filter } = getState();

  if (patients.length === 0) {
    return h(
      "p",
      { class: "report-empty" },
      emptyFilterMessage(filter),
    ) as HTMLElement;
  }

  return h(
    "div",
    { class: "bed-list" },

    patients.map((patient) =>
      BedCard(patient, {
        cares,
        now,
        filter,
      }),
    ),
  ) as HTMLElement;
}

// Ao trocar de página, volta para o topo da lista
function irParaPagina(page: number): void {
  setPage(page);
  document.querySelector(".bed-list")?.scrollIntoView({ block: "start" });
}

// Página de leitos

export const BedListPage = (): Node[] => {
  const { cares, now, filter, page } = getState();

  // com filtro, só os leitos que têm cuidado nesse estado; depois, a página
  const slice = paginate(
    patientsMatchingFilter(getScopedPatients(), cares, now, filter),
    page,
  );

  return [
    ...ShiftOverview("lista"),
    BedList(slice.items),
    Pagination({ slice, label: "leitos", onChange: irParaPagina }),
  ].filter((node): node is Node => node !== null);
};
