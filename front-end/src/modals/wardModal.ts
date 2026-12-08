import { h } from "../utils/dom.js";
import { getState } from "../store.js";
import { careState, caresOf } from "../utils/care.js";
import { Button } from "../components/button.js";
import { closeModal, openModal } from "./modal.js";
import { openPatientModal } from "./PatientModal.js";

const stat = (label: string, value: number, late = false) =>
  h(
    "div",
    { class: late ? "report-stat report-stat--late" : "report-stat" },
    h("span", {}, label),
    h("strong", {}, value),
  );

export function openWardModal(ward: string): void {
  openModal({
    size: "lg",

    render: () => {
      const { patients, cares, now } = getState();

      const beds = patients.filter((p) => p.ward === ward);
      const wardCares = beds.flatMap((p) => caresOf(cares, p.id));
      const late = wardCares.filter((c) => careState(c, now) === "late").length;

      return {
        title: ward,

        content: [
          h(
            "div",
            { class: "report-stats" },
            stat("Pacientes", beds.length),
            stat("Pendentes", wardCares.filter((c) => !c.done).length),
            stat("Concluídos", wardCares.filter((c) => c.done).length),
            stat("Atrasados", late, true),
          ),

          h("h3", { class: "report-title" }, "Leitos"),

          beds.length
            ? h(
                "div",
                {},
                beds.map((p) =>
                  h(
                    "div",
                    { class: "ward-row" },
                    h("strong", {}, p.bed),
                    h(
                      "div",
                      {},
                      h("p", {}, p.name),
                      h(
                        "small",
                        {},
                        `${p.nurse || "Sem enfermeiro"} · ${caresOf(cares, p.id).filter((c) => !c.done).length} pendentes`,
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
                  ),
                ),
              )
            : h("p", { class: "report-empty" }, "Nenhum paciente nesta ala."),
        ],
      };
    },
  });
}
