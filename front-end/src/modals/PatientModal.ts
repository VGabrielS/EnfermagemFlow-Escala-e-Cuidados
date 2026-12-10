import { h } from "../utils/dom.js";
import {
  addHistory,
  assignNurse,
  getState,
  historyLoaded,
  isChief,
  loadHistory,
} from "../store.js";
import { RECORD_TYPES } from "../data/mock.js";

import type { Patient, Care, HistoryEntry, RecordType } from "../data/mock.js";

import { caresOf, nextDose, patientInfo } from "../utils/care.js";
import { Button } from "../components/button.js";
import { CareRow } from "../components/careRow.js";
import { DoseTime } from "../components/doseTime.js";
import { Field } from "../components/fields.js";
import { Segmented } from "../components/segmented.js";
import { TagList } from "../components/tagList.js";
import { openModal } from "./modal.js";

// Tipos

type PatientTab = "ficha" | "historico";

interface SheetTabProps {
  patient: Patient;
  cares: Care[];
  now: string;
}

interface HistoryTabProps {
  patient: Patient;
  entries: HistoryEntry[];
  visible: number;
  onMore: () => void;
}

// Histórico longo: mostra os mais recentes e libera mais a cada clique
const HISTORICO_POR_VEZ = 10;

// Componentes auxiliares

const label = (text: string): HTMLParagraphElement =>
  h("p", { class: "section-label" }, text) as HTMLParagraphElement;

// Aba: Ficha do paciente

function SheetTab({ patient, cares, now }: SheetTabProps): Node[] {
  const next = nextDose(patient, now);

  return [
    ...(isChief()
      ? [
          h(
            "form",
            {
              class: "history-form",
              onSubmit: async (event: SubmitEvent) => {
                event.preventDefault();
                const form = event.currentTarget as HTMLFormElement;
                const data = new FormData(form);

                const botao = form.querySelector<HTMLButtonElement>(
                  "button[type=submit]",
                );
                if (botao) botao.disabled = true;

                const ok = await assignNurse(
                  patient.id,
                  String(data.get("nurse")),
                );

                // sucesso: o recarregar() redesenha a ficha com o novo nome
                if (!ok && botao) botao.disabled = false;
              },
            },
            Field({
              label: "Enfermeiro designado",
              name: "nurse",
              options: getState()
                .staff.filter((e) => e.cargo === "enfermeiro")
                .map((e) => e.nome),
              value: patient.nurse,
            }),
            Button({ label: "Salvar", type: "submit" }),
          ),
        ]
      : []),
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

    label("Cuidados no plantão"),

    h(
      "div",
      { class: "care-box" },

      cares.map((care) => CareRow(care, { now, compact: true })),
    ),
  ];
}

// Item do histórico

function HistoryItem(entry: HistoryEntry): HTMLDivElement {
  return h(
    "div",
    { class: "history-item" },

    h(
      "div",
      { class: "history-item__when" },

      h("span", { class: "history-item__time" }, entry.time),

      h(
        "span",
        { class: "history-item__sub" },
        entry.current ? "Plantão atual" : entry.date,
      ),
    ),

    h(
      "div",
      { class: "history-item__body" },

      h(
        "p",
        { class: "history-item__type" },

        entry.type,

        h("span", { class: "history-item__author" }, ` · ${entry.author}`),
      ),

      h("p", { class: "history-item__text" }, entry.text),
    ),
  ) as HTMLDivElement;
}

// Aba: Histórico

function HistoryTab({
  patient,
  entries,
  visible,
  onMore,
}: HistoryTabProps): Node[] {
  const shown = entries.slice(0, visible);
  const remaining = entries.length - shown.length;
  const onSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();

    const form = event.currentTarget as HTMLFormElement;
    const data = new FormData(form);

    const text = String(data.get("text") ?? "").trim();
    if (!text) return;

    const botao = form.querySelector<HTMLButtonElement>("button[type=submit]");
    if (botao) botao.disabled = true; // evita registro duplicado

    const ok = await addHistory(patient.id, {
      type: String(data.get("type") ?? "") as RecordType,
      text,
    });

    // Sucesso: o recarregar() já redesenha o modal com o formulário vazio.
    // Erro: mantém o texto digitado e libera o botão.
    if (!ok && botao) botao.disabled = false;
  };

  return [
    h(
      "form",
      {
        class: "history-form",
        onSubmit,
      },

      Field({
        label: "Tipo de registro",
        name: "type",
        options: RECORD_TYPES,
        value: RECORD_TYPES[0],
      }),

      Field({
        label: "Registro",
        name: "text",
        placeholder: "Ex.: Paciente refere dor 4/10, sem sinais flogísticos",
      }),

      h(
        "div",
        { class: "history-form__actions" },

        Button({
          label: "+ Adicionar ao histórico",
          type: "submit",
        }),
      ),
    ),

    h(
      "p",
      { class: "muted-s" },
      remaining > 0
        ? `Mostrando ${shown.length} de ${entries.length} registros`
        : `${entries.length} ${entries.length === 1 ? "registro" : "registros"}`,
    ),

    h("div", {}, shown.map(HistoryItem)),

    remaining > 0
      ? h(
          "div",
          { class: "history-more" },
          Button({
            label: `Ver mais (${Math.min(HISTORICO_POR_VEZ, remaining)} de ${remaining} restantes)`,
            variant: "outline",
            onClick: onMore,
          }),
        )
      : null,
  ].filter((node): node is HTMLElement => node !== null);
}

// Modal do paciente

export function openPatientModal(
  patientId: string,
  initialTab: PatientTab = "ficha",
  onBack?: () => void,
): void {
  let tab: PatientTab = initialTab;
  let visible = HISTORICO_POR_VEZ;

  // busca o histórico só deste paciente; ao chegar, o modal se redesenha
  if (!historyLoaded(patientId)) void loadHistory(patientId);

  openModal({
    size: "lg",

    render: ({ refresh }) => {
      const { patients, cares, history, now } = getState();

      const patient = patients.find((p) => p.id === patientId);

      // Verifica se o paciente existe

      if (!patient) {
        return {
          title: "Paciente não encontrado",
          content: [h("p", {}, "Não foi possível localizar o paciente.")],
        };
      }

      const entries = history.filter((entry) => entry.patientId === patientId);

      // Navegação entre abas

      const tabs = Segmented({
        block: true,
        label: "Seções da ficha",
        value: tab,

        items: [
          { value: "ficha", label: "Ficha" },
          {
            value: "historico",
            label: "Histórico",
            count: entries.length,
          },
        ],

        onChange: (next: PatientTab) => {
          tab = next;
          refresh();
        },
      });

      return {
        title: `Leito ${patient.bed}`,
        onBack,
        content: [
          h(
            "div",
            { class: "sheet-head" },

            h(
              "div",
              {},

              h("p", { class: "sheet-head__name" }, patient.name),

              h("p", { class: "muted-s" }, patientInfo(patient)),
            ),

            h(
              "div",
              { class: "next-dose" },

              "Próxima dose",

              h(
                "span",
                { class: "next-dose__time" },
                nextDose(patient, now) ?? "--:--",
              ),
            ),
          ),

          tabs,

          ...(tab === "ficha"
            ? SheetTab({
                patient,
                cares: caresOf(cares, patientId),
                now,
              })
            : historyLoaded(patientId)
              ? HistoryTab({
                  patient,
                  entries,
                  visible,
                  onMore: () => {
                    visible += HISTORICO_POR_VEZ;
                    refresh();
                  },
                })
              : [h("p", { class: "report-empty" }, "Carregando histórico…")]),
        ],
      };
    },
  });
}
