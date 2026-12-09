import { h, plural } from "../utils/dom.js";
import {
  getScopedPatients,
  getState,
  isChief,
  setPatientsPage,
} from "../store.js";

import {
  careState,
  caresOf,
  hasLate,
  nextDose,
  patientInfo,
} from "../utils/care.js";

import type { Care, Patient } from "../data/mock.js";

import { Button } from "../components/button.js";
import { DoseTime } from "../components/doseTime.js";
import { PageHeader } from "../components/pageHeader.js";
import { TagList } from "../components/tagList.js";

import { Pagination, paginate } from "../components/pagination.js";
import { WardSelect } from "../components/shiftOverview.js";

import { openPatientModal } from "../modals/PatientModal.js";

// Tipos

interface PatientCardProps {
  cares: Care[];
  now: string;
}

interface FootStatus {
  text: string;
  danger: boolean;
}

// Rótulo de seção

const label = (text: string): HTMLElement =>
  h("p", { class: "section-label" }, text) as HTMLElement;

// Status dos cuidados

function footStatus(cares: Care[], now: string): FootStatus {
  const states = cares.map((care) => careState(care, now));

  const late = states.filter((state) => state === "late").length;

  // pendentes = no prazo + atenção (os atrasados já contam acima)
  const pending = states.filter(
    (state) => state === "pending" || state === "warning",
  ).length;
  return late
    ? {
        text: plural(late, "atrasado", "atrasados"),
        danger: true,
      }
    : {
        text: plural(pending, "pendente", "pendentes"),
        danger: false,
      };
}

// Cartão do paciente

function PatientCard(
  patient: Patient,
  { cares, now }: PatientCardProps,
): HTMLElement {
  const patientCares = caresOf(cares, patient.id);

  const next = nextDose(patient, now);

  const status = footStatus(patientCares, now);

  return h(
    "article",
    { class: "patient-card" },

    // Cabeçalho do cartão

    h(
      "header",
      { class: "patient-card__head" },

      h(
        "span",
        {
          class: `patient-card__bed${
            hasLate(patientCares, now) ? " is-late" : ""
          }`,
        },
        patient.bed,
      ),

      h(
        "div",
        { class: "patient-card__who" },

        h("h2", { class: "patient-card__name" }, patient.name),

        h("p", { class: "patient-card__info" }, patientInfo(patient)),
      ),

      h(
        "div",
        { class: "next-dose" },

        "Próxima dose",

        h("span", { class: "next-dose__time" }, next ?? "--:--"),
      ),
    ),

    // Corpo do cartão

    h(
      "div",
      { class: "patient-card__body" },

      label("Pontos de atenção"),

      TagList(patient.alerts),

      label("Resumo"),

      h("p", { class: "summary" }, patient.summary),

      label("Medicação"),

      h(
        "div",
        {},

        patient.meds.map((med) =>
          h(
            "div",
            { class: "med-row" },

            h("span", {}, med.name),

            h(
              "span",
              { class: "med-row__times" },

              med.times.map((time) => DoseTime(time, time === next)),
            ),
          ),
        ),
      ),
    ),

    // Rodapé do cartão

    h(
      "footer",
      { class: "patient-card__foot" },

      h("span", { class: "foot-label" }, "Designado"),

      h("span", { class: "foot-name" }, patient.nurse),

      h(
        "div",
        { class: "foot-actions" },

        h(
          "span",
          {
            class: `foot-status${status.danger ? " foot-status--danger" : ""}`,
          },
          status.text,
        ),

        // Botão histórico

        Button({
          label: "Histórico",
          variant: "ghost",
          onClick: () => openPatientModal(patient.id, "historico"),
        }),

        // Botão abrir ficha

        Button({
          label: "Abrir ficha",
          variant: "secondary",
          onClick: () => openPatientModal(patient.id),
        }),
      ),
    ),
  ) as HTMLElement;
}

// Página de pacientes

const CARDS_POR_PAGINA = 12; // 4 linhas de 3 cartões

function irParaPagina(page: number): void {
  setPatientsPage(page);
  window.scrollTo({ top: 0 });
}

export function PatientsPage(): Node[] {
  const { cares, now, ward, patientsPage } = getState();
  const patients = getScopedPatients(); // os visíveis, só da ala escolhida
  const slice = paginate(patients, patientsPage, CARDS_POR_PAGINA);

  const nodes: (Node | null)[] = [
    PageHeader(
      isChief() ? (ward ?? "Pacientes") : "Meus pacientes",
      `${plural(patients.length, "leito ocupado", "leitos ocupados")} · ${now}`,
    ),

    // Filtro de ala (só a chefe): o mesmo da tela inicial
    isChief()
      ? (h("div", { class: "toolbar toolbar--end" }, WardSelect()) as HTMLElement)
      : null,

    slice.items.length
      ? h(
          "div",
          { class: "patient-grid" },
          slice.items.map((patient) => PatientCard(patient, { cares, now })),
        )
      : h("p", { class: "report-empty" }, "Nenhum paciente nesta ala."),

    Pagination({ slice, label: "pacientes", onChange: irParaPagina }),
  ];

  return nodes.filter((node): node is Node => node !== null);
}