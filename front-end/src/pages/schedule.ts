import { h } from "../utils/dom.js";
import { getScopedPatients, getState, setPage } from "../store.js";
import { Pagination, paginate } from "../components/pagination.js";
import { shiftHourLabels } from "../utils/time.js";

import {
  FILTERS,
  careState,
  caresOf,
  emptyFilterMessage,
  hasLate,
  patientsMatchingFilter,
} from "../utils/care.js";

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

function Timeline(patients: Patient[]): HTMLElement {
  const { cares, now, filter } = getState();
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

      patients.length > 0
        ? patients.map((patient) =>
            BedRow(patient, {
              cares,
              now,
              filter,
            }),
          )
        : h("p", { class: "report-empty" }, emptyFilterMessage(filter)),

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

// Ao trocar de página, volta para o topo da grade
function irParaPagina(page: number): void {
  setPage(page);
  document.querySelector(".schedule")?.scrollIntoView({ block: "start" });
}

export const SchedulePage = (): Node[] => {
  const { cares, now, filter, page } = getState();

  // com filtro, só os leitos que têm cuidado nesse estado; depois, a página
  const slice = paginate(
    patientsMatchingFilter(getScopedPatients(), cares, now, filter),
    page,
  );

  return [
    ...ShiftOverview("grade"),
    Timeline(slice.items),
    Pagination({ slice, label: "leitos", onChange: irParaPagina }),
    AttentionBoards(),
  ].filter((node): node is Node => node !== null);
};
