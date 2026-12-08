import { h } from "../utils/dom.js";
import { getState, getVisiblePatients } from "../store.js";

import { FILTERS, careState, caresOf, hasLate } from "../utils/care.js";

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

function BedList(): HTMLElement {
  const { cares, now, filter } = getState();
  const patients = getVisiblePatients();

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

// Página de leitos

export const BedListPage = (): Node[] => [...ShiftOverview("lista"), BedList()];
