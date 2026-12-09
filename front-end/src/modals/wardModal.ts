import { h } from "../utils/dom.js";
import { getState } from "../store.js";
import { careState, caresOf } from "../utils/care.js";
import { Button } from "../components/button.js";
import { closeModal, openModal } from "./modal.js";
import { openPatientModal } from "./PatientModal.js";

import type { CareState } from "../utils/care.js";

// Caixinha de número no topo, colorida pelo estado
const stat = (label: string, value: number, tone: CareState | "total") =>
  h(
    "div",
    { class: `ward-stat ward-stat--${tone}` },
    h("span", {}, label),
    h("strong", {}, value),
  );

// O estado mais grave entre os cuidados do leito (define a cor do leito)
const GRAVIDADE: CareState[] = ["late", "warning", "pending", "done"];

function piorEstado(states: CareState[]): CareState | null {
  return GRAVIDADE.find((state) => states.includes(state)) ?? null;
}

const plural = (n: number, um: string, varios: string): string =>
  `${n} ${n === 1 ? um : varios}`;

export function openWardModal(ward: string): void {
  openModal({
    size: "lg",

    render: () => {
      const { patients, cares, now, shift } = getState();

      const beds = patients.filter((p) => p.ward === ward);
      const states = beds
        .flatMap((p) => caresOf(cares, p.id))
        .map((c) => careState(c, now));
      const count = (state: CareState) =>
        states.filter((s) => s === state).length;

      return {
        title: ward,

        content: [
          h(
            "p",
            { class: "ward-subtitle" },
            `Tarefas da ala no plantão atual · ${shift.name}, ${shift.window}`,
          ),

          h(
            "div",
            { class: "ward-stats" },
            stat("Pacientes", beds.length, "total"),
            stat("No prazo", count("pending"), "pending"),
            stat("Atenção", count("warning"), "warning"),
            stat("Atrasados", count("late"), "late"),
            stat("Concluídos", count("done"), "done"),
          ),

          h("h3", { class: "report-title" }, "Leitos"),

          beds.length
            ? h(
                "div",
                {},
                beds.map((p) => {
                  const own = caresOf(cares, p.id);
                  const pior = piorEstado(own.map((c) => careState(c, now)));
                  const abertos = own.filter((c) => !c.done).length;

                  return h(
                    "div",
                    { class: `ward-row${pior ? ` ward-row--${pior}` : ""}` },
                    h("strong", { class: "ward-row__bed" }, p.bed),
                    h(
                      "div",
                      {},
                      h("p", {}, p.name),
                      h(
                        "small",
                        {},
                        pior &&
                          h("span", {
                            class: `dot dot--${pior}`,
                            "aria-hidden": "true",
                          }),
                        `${p.nurse || "Sem enfermeiro"} · ${plural(abertos, "pendente", "pendentes")}`,
                      ),
                    ),
                    Button({
                      label: "Abrir ficha",
                      variant: "secondary",
                      onClick: () => {
                        closeModal();
                        openPatientModal(p.id, "ficha", () =>
                          openWardModal(ward),
                        );
                      },
                    }),
                  );
                }),
              )
            : h("p", { class: "report-empty" }, "Nenhum paciente nesta ala."),
        ],
      };
    },
  });
}