import { h } from "../utils/dom.js";
import { getState, getVisibleCares } from "../store.js";

import { byTime, careState } from "../utils/care.js";

import { formatDuration, minutesUntil } from "../utils/time.js";

import { openCareModal } from "../modals/careModal.js";

import type { Care, Patient } from "../data/mock.js";

// Tipos

type BoardTone = "danger" | "normal";

interface BoardProps {
  title: string;
  rows: Node[];
  empty?: string;
  tone?: BoardTone;
}

interface BoardRowProps {
  care: Care;
  bed: string;
  patientName: string;
  timeLabel: string;
  tone?: BoardTone;
}

// Painel

function Board({ title, rows, empty, tone }: BoardProps): HTMLElement {
  return h(
    "section",
    { class: "board" },

    h(
      "div",
      {
        class: `board__head${tone === "danger" ? " board__head--danger" : ""}`,
      },

      h("h2", {}, title),

      h("span", { class: "board__count" }, rows.length),
    ),

    rows.length
      ? rows
      : h(
          "p",
          { class: "board__empty" },
          empty ?? "Nenhum cuidado registrado.",
        ),
  );
}

// Linha do painel

function BoardRow({
  care,
  bed,
  patientName,
  timeLabel,
  tone,
}: BoardRowProps): HTMLButtonElement {
  const danger = tone === "danger";

  return h(
    "button",
    {
      type: "button",
      class: "board__row",
      onClick: () => openCareModal(care.id),
    },

    h(
      "span",
      {
        class: `board__bed${danger ? " board__bed--danger" : ""}`,
      },
      bed,
    ),

    h(
      "span",
      { class: "board__text" },

      h("span", { class: "board__title" }, care.title),

      h("span", { class: "board__detail" }, `${care.time} · ${patientName}`),
    ),

    h(
      "span",
      {
        class: `board__time${danger ? " board__time--danger" : ""}`,
      },
      timeLabel,
    ),
  ) as HTMLButtonElement;
}

// Painéis de atenção

export function AttentionBoards(): HTMLElement {
  const { patients, now } = getState();
  const cares = getVisibleCares();

  // Localiza o paciente associado ao cuidado

  const patientOf = (care: Care): Patient | undefined =>
    patients.find((p) => p.id === care.patientId);

  // Converte cuidado em linha do painel

  const toRow = (
    care: Care,
    timeLabel: string,
    tone?: BoardTone,
  ): Node | null => {
    const patient = patientOf(care);

    if (!patient) return null;

    return BoardRow({
      care,
      bed: patient.bed,
      patientName: patient.name,
      timeLabel,
      tone,
    });
  };

  const sorted = [...cares].sort(byTime);

  // Cuidados atrasados

  const late = sorted.filter((c) => careState(c, now) === "late");

  // Cuidados de prioridade alta

  const high = sorted.filter((c) => c.priority === "high" && !c.done);

  // Medicações pendentes

  const medication = sorted.filter(
    (c) => c.category === "Medicação" && careState(c, now) === "pending",
  );

  return h(
    "div",
    { class: "boards" },

    // Painel de atrasados

    Board({
      title: "Atrasados",
      tone: "danger",

      rows: late
        .map((c) =>
          toRow(
            c,
            `há ${formatDuration(-minutesUntil(c.time, now))}`,
            "danger",
          ),
        )
        .filter((row): row is Node => row !== null),
    }),

    // Painel de prioridade alta

    Board({
      title: "Prioridade alta",
      empty: "Nenhum cuidado de prioridade alta pendente.",

      rows: high
        .map((c) =>
          toRow(
            c,
            careState(c, now) === "late"
              ? "atrasado"
              : `em ${formatDuration(minutesUntil(c.time, now))}`,
          ),
        )
        .filter((row): row is Node => row !== null),
    }),

    // Painel de medicação

    Board({
      title: "Medicação",

      rows: medication
        .map((c) => toRow(c, `em ${formatDuration(minutesUntil(c.time, now))}`))
        .filter((row): row is Node => row !== null),
    }),
  );
}
