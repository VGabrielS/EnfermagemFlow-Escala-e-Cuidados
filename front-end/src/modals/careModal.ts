import { h } from "../utils/dom.js";

import { completeCare, confirmMaterial, getState } from "../store.js";

import { careState } from "../utils/care.js";

import type { Care, Patient } from "../data/mock.js";

import { formatDuration, minutesUntil } from "../utils/time.js";

import { Button } from "../components/button.js";
import { TagList } from "../components/tagList.js";
import { closeModal, openModal } from "./modal.js";
import { openPatientModal } from "./PatientModal.js";

// Tipos

type CareStatus = ReturnType<typeof careState>;

type StepStatus = "done" | "current" | "upcoming";

interface StepProps {
  number: number;
  title: string;
  text: string;
  status: StepStatus;
  action?: Node | false | null;
}

// Etapas do cuidado

function Step({
  number,
  title,
  text,
  status,
  action,
}: StepProps): HTMLDivElement {
  return h(
    "div",
    { class: `step step--${status}` },

    h("span", { class: "step__badge" }, status === "done" ? "✓" : number),

    h(
      "div",
      { class: "step__body" },

      h("p", { class: "step__title" }, title),

      h("p", { class: "step__text" }, text),

      action && h("div", { class: "step__action" }, action),
    ),
  ) as HTMLDivElement;
}

// Faixa "Tarefa concluída", com a hora e quem concluiu

function CompletedNote(care: Care): HTMLDivElement {
  const detalhes = [
    care.completedAt ? `às ${care.completedAt}` : null,
    care.completedBy ? `por ${care.completedBy}` : null,
  ].filter(Boolean);

  return h(
    "div",
    { class: "care-done", role: "status" },

    h("span", { class: "care-done__icon", "aria-hidden": "true" }, "✓"),

    h(
      "div",
      {},
      h("p", { class: "care-done__title" }, "Tarefa concluída"),
      detalhes.length > 0 &&
        h("p", { class: "care-done__meta" }, detalhes.join(" · ")),
    ),
  ) as HTMLDivElement;
}

// Faixa "Repassada do plantão anterior", com o prazo original

function CarriedNote(care: Care): HTMLDivElement {
  return h(
    "div",
    { class: "care-carried", role: "note" },
    h("span", { class: "care-carried__icon", "aria-hidden": "true" }, "↪"),
    h(
      "div",
      {},
      h("p", { class: "care-carried__title" }, "Repassada do plantão anterior"),
      h(
        "p",
        { class: "care-carried__meta" },
        `Prazo original: ${care.carriedFrom}`,
      ),
    ),
  ) as HTMLDivElement;
}

// Contagem regressiva

function Countdown(care: Care, now: string, state: CareStatus): HTMLDivElement {
  const minutes = minutesUntil(care.time, now);

  // Rótulo e cor de acordo com o estado (no prazo, atenção, atrasado)
  const label =
    state === "late"
      ? "Atrasado há"
      : minutes < 0
        ? "Na tolerância · passou há"
        : "Tempo para aplicação";

  const tone =
    state === "late"
      ? " countdown--late"
      : state === "warning"
        ? " countdown--warning"
        : "";

  return h(
    "div",
    { class: `countdown${tone}` },

    h("span", { class: "countdown__label" }, label),

    h("span", { class: "countdown__value" }, formatDuration(Math.abs(minutes))),
  ) as HTMLDivElement;
}

// Modal de execução do cuidado

export function openCareModal(careId: string): void {
  openModal({
    size: "sm",

    render: () => {
      const { cares, patients, now } = getState();

      // Localiza o cuidado

      const care = cares.find((c) => c.id === careId);

      if (!care) {
        return {
          title: "Cuidado não encontrado",
          content: [h("p", {}, "Não foi possível localizar este cuidado.")],
        };
      }

      // Localiza o paciente

      const patient = patients.find((p) => p.id === care.patientId);

      if (!patient) {
        return {
          title: "Paciente não encontrado",
          content: [
            h(
              "p",
              {},
              "Não foi possível localizar o paciente associado a este cuidado.",
            ),
          ],
        };
      }

      // Estado atual do cuidado

      const state = careState(care, now);

      const done = state === "done";

      return {
        title: `Leito ${patient.bed}`,

        content: [
          // Cabeçalho do cuidado

          h(
            "div",
            { class: "care-head" },

            h("p", { class: "care-head__time" }, care.time),

            h(
              "div",
              {},

              h("p", { class: "muted-s" }, care.category),

              h("p", { class: "care-head__title" }, care.title),

              h(
                "p",
                { class: "muted-s" },
                `${patient.name} · ${care.responsible}`,
              ),
            ),
          ),

          // Contagem regressiva
          // Veio do plantão anterior

          ...(care.carriedFrom ? [CarriedNote(care)] : []),
          ...(done ? [] : [Countdown(care, now, state)]),

          // Alertas do paciente

          TagList(patient.alerts),

          // Primeira etapa

          Step({
            number: 1,
            title: "Separar o material",

            text: "Buscar no posto ou na farmácia o material necessário para o procedimento.",

            status: care.stepOneDone ? "done" : "current",

            action: !care.stepOneDone
              ? Button({
                  label: "✓ Material separado",
                  onClick: async (event: Event) => {
                    const botao = event.currentTarget as HTMLButtonElement;
                    botao.disabled = true;
                    if (!(await confirmMaterial(care.id)))
                      botao.disabled = false;
                  },
                })
              : null,
          }),

          // Segunda etapa

          Step({
            number: 2,
            title: "Aplicar no paciente",

            text: `Ir ao leito ${patient.bed}, ${patient.name}. Conferir identificação na pulseira antes de realizar.`,

            status: done ? "done" : care.stepOneDone ? "current" : "upcoming",

            action:
              care.stepOneDone && !done
                ? Button({
                    label: "✓ Concluir cuidado",
                    onClick: async (event: Event) => {
                      const botao = event.currentTarget as HTMLButtonElement;
                      botao.disabled = true;
                      if (!(await completeCare(care.id)))
                        botao.disabled = false;
                    },
                  })
                : null,
          }),

          // Confirmação: aparece depois de "Concluir cuidado"

          ...(done ? [CompletedNote(care)] : []),

          // Atalho para ficha do paciente

          Button({
            label: "Ficha do paciente",
            variant: "ghost",

            onClick: () => {
              closeModal();
              
              openPatientModal(patient.id);
            },
          }),
        ],
      };
    },
  });
}
