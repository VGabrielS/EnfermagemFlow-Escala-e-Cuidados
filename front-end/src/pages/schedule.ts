import { h } from "../utils/dom.js";
import { getState, getVisiblePatients } from "../store.js";
import { shiftHourLabels } from "../utils/time.js";

import { FILTERS, careState, caresOf, hasLate } from "../utils/care.js";

import { shiftOffset } from "../utils/time.js";

import type { Care, Patient } from "../data/mock.js";

import { AttentionBoards } from "../components/boards.js";
import { CareChip } from "../components/careChip.js";
import { ShiftOverview } from "../components/shiftOverview.js";

import { openCareModal } from "../modals/careModal.js";

// Tipos

interface TimelineHour {
  offset: number;
  label: string;
}

interface BedRowProps {
  cares: Care[];
  now: string;
  filter: ReturnType<typeof getState>["filter"];
}

// Horários da linha do tempo

const hoursOfShift = (): TimelineHour[] =>
  shiftHourLabels().map((label, index) => ({ offset: index * 2, label }));

// Marcação dos horários

const hourAt = ({ offset, label }: TimelineHour): HTMLElement =>
  h(
    "span",
    {
      class: `timeline__hour${offset === 12 ? " timeline__hour--end" : ""}`,
      style: `--h:${offset}`,
    },
    label,
  ) as HTMLElement;

// Linha do leito

function BedRow(
  patient: Patient,
  { cares, now, filter }: BedRowProps,
): HTMLElement {
  const patientCares = caresOf(cares, patient.id);

  const selectedFilter = FILTERS.find((item) => item.value === filter);

  const visible = patientCares.filter(
    (care) => selectedFilter?.match(careState(care, now)) ?? false,
  );

  return h(
    "div",
    { class: "timeline__row" },

    // Número do leito

    h(
      "span",
      {
        class: `timeline__bed${hasLate(patientCares, now) ? " is-late" : ""}`,
      },
      patient.bed,
    ),

    // Nome do paciente

    h("span", { class: "timeline__patient" }, patient.shortName),

    // Cuidados visíveis

    visible.map((care) => CareChip(care, now, () => openCareModal(care.id))),
  ) as HTMLElement;
}

// Linha do tempo

function Timeline(): HTMLElement {
  const { cares, now, filter } = getState();
  const patients = getVisiblePatients();

  const nowOffset = shiftOffset(now) / 60;

  return h(
    "div",
    { class: "schedule" },

    h(
      "div",
      { class: "timeline" },

      // Cabeçalho dos horários

      h(
        "div",
        { class: "timeline__hours" },

        h("span", { class: "timeline__bed-label" }, "Leito"),

        hoursOfShift().map(hourAt),
      ),

      // Leitos e cuidados

      patients.map((patient) =>
        BedRow(patient, {
          cares,
          now,
          filter,
        }),
      ),

      // Indicador do horário atual

      h("div", {
        class: "timeline__now",
        style: `--h:${nowOffset}`,
      }),

      // Etiqueta do horário atual

      h(
        "span",
        {
          class: "timeline__now-badge",
          style: `--h:${nowOffset}`,
        },
        now,
      ),
    ),
  ) as HTMLElement;
}

// Página de aprazamento

export const SchedulePage = (): Node[] => [
  ...ShiftOverview("grade"),
  Timeline(),
  AttentionBoards(),
];
