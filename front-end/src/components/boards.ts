import { h } from "../utils/dom.js";
import { getScopedCares, getState } from "../store.js";

import { byTime, careState, dueLabel } from "../utils/care.js";

import { formatDuration, minutesUntil } from "../utils/time.js";

import { openCareModal } from "../modals/careModal.js";
import { paginate } from "./pagination.js";

import type { Care, Patient } from "../data/mock.js";

// Tipos

type BoardTone = "danger" | "warning" | "normal";

interface BoardProps {
  id: string; // identifica o painel para lembrar a página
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

// Painel (paginado: 5 linhas por página)

const LINHAS_POR_PAGINA = 5;

// Página de cada painel, lembrada entre as atualizações automáticas
const paginaDoPainel: Record<string, number> = {};

function Board({ id, title, rows, empty, tone }: BoardProps): HTMLElement {
  const slice = paginate(rows, paginaDoPainel[id] ?? 1, LINHAS_POR_PAGINA);
  paginaDoPainel[id] = slice.page; // se a lista diminuiu, fica na última página que existe

  // Troca a página só deste painel, sem redesenhar a tela toda
  const irPara = (page: number) => (event: Event) => {
    paginaDoPainel[id] = page;
    const atual = (event.currentTarget as HTMLElement).closest(".board");
    atual?.replaceWith(Board({ id, title, rows, empty, tone }));
  };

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
      ? slice.items
      : h(
          "p",
          { class: "board__empty" },
          empty ?? "Nenhum cuidado registrado.",
        ),

    // Rodapé com as páginas (só aparece com mais de uma página)

    slice.totalPages > 1 &&
      h(
        "div",
        { class: "board__pager" },

        h(
          "button",
          {
            type: "button",
            class: "board__pager-btn",
            "aria-label": `${title}: página anterior`,
            disabled: slice.page === 1,
            onClick: irPara(slice.page - 1),
          },
          "‹",
        ),

        h(
          "span",
          { class: "board__pager-info" },
          `${slice.first}–${slice.last} de ${slice.total}`,
        ),

        h(
          "button",
          {
            type: "button",
            class: "board__pager-btn",
            "aria-label": `${title}: próxima página`,
            disabled: slice.page === slice.totalPages,
            onClick: irPara(slice.page + 1),
          },
          "›",
        ),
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
  const timeTone = tone && tone !== "normal" ? ` board__time--${tone}` : "";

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
        class: `board__time${timeTone}`,
      },
      timeLabel,
    ),
  ) as HTMLButtonElement;
}

// Painéis de atenção

export function AttentionBoards(): HTMLElement {
  const { patients, now } = getState();
  const cares = getScopedCares();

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

  // Cor do prazo na linha: atrasado (vermelho), atenção (amarelo) ou normal
  const toneOf = (care: Care): BoardTone => {
    const state = careState(care, now);
    return state === "late" ? "danger" : state === "warning" ? "warning" : "normal";
  };

  // Cuidados atrasados

  const late = sorted.filter((c) => careState(c, now) === "late");

  // Cuidados de prioridade alta

  const high = sorted.filter((c) => c.priority === "high" && !c.done);

  // Medicações pendentes
  // (no prazo ou em atenção; as atrasadas já estão no painel de atrasados)

  const medication = sorted.filter((c) => {
    const state = careState(c, now);
    return c.category === "Medicação" && (state === "pending" || state === "warning");
  });

  return h(
    "div",
    { class: "boards" },

    // Painel de atrasados

    Board({
      id: "atrasados",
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
      id: "prioridade",
      title: "Prioridade alta",
      empty: "Nenhum cuidado de prioridade alta pendente.",

      rows: high
        .map((c) => toRow(c, dueLabel(c, now), toneOf(c)))
        .filter((row): row is Node => row !== null),
    }),

    // Painel de medicação

    Board({
      id: "medicacao",
      title: "Medicação",

      rows: medication
        .map((c) => toRow(c, dueLabel(c, now), toneOf(c)))
        .filter((row): row is Node => row !== null),
    }),
  );
}