import { h } from "../utils/dom.js";
import { addCare, getState } from "../store.js";
import { CATEGORIES } from "../data/mock.js";

import type { Category } from "../data/mock.js";

import { Button } from "../components/button.js";
import { Field } from "../components/fields.js";
import { Segmented } from "../components/segmented.js";
import { closeModal, openModal } from "./modal.js";

// Tipos

type Priority = "normal" | "high";

// Modal de novo cuidado

export function openNewCareModal(): void {
  let priority: Priority = "normal";

  openModal({
    size: "md",

    render: () => {
      const onSubmit = async (event: SubmitEvent): Promise<void> => {
        event.preventDefault();

        const form = event.currentTarget as HTMLFormElement;
        const data = new FormData(form);

        const bed = String(data.get("bed") ?? "")
          .trim()
          .toLowerCase();

        const patient = getState().patients.find(
          (p) => p.bed.toLowerCase() === bed,
        );

        if (!patient) {
          const bedInput = form.elements.namedItem(
            "bed",
          ) as HTMLInputElement | null;

          if (bedInput) {
            bedInput.setCustomValidity("Leito não encontrado");
            bedInput.reportValidity();
          }

          return;
        }

        const botao = form.querySelector<HTMLButtonElement>(
          "button[type=submit]",
        );
        if (botao) botao.disabled = true; // evita criar a tarefa duas vezes

        const ok = await addCare({
          patientId: patient.id,
          title: String(data.get("title") ?? "").trim(),
          time: String(data.get("time") ?? ""),
          category: String(data.get("category") ?? "") as Category,
          procedure: String(data.get("procedure") ?? "").trim(),
          responsible: String(data.get("responsible") ?? ""),
          priority,
        });

        if (ok) closeModal();
        else if (botao) botao.disabled = false; // deu erro: mantém o modal e o que foi digitado
      };

      const { wards, staff } = getState();
      const nomesDaEquipe = staff.map((e) => e.nome);

      const form = h(
        "form",
        {
          class: "form",
          onSubmit,
        },

        Field({
          label: "Ala",
          name: "ward",
          options: wards,
          value: wards[0],
        }),

        h(
          "div",
          { class: "form-row" },

          Field({
            label: "Leito",
            name: "bed",
            placeholder: "12A",
            autocomplete: "off",
            onInput: (event: Event) => {
              (event.target as HTMLInputElement).setCustomValidity("");
            },
          }),

          Field({
            label: "Horário limite",
            name: "time",
            type: "time",
          }),
        ),

        Field({
          label: "Título",
          name: "title",
          placeholder: "Ex.: Dipirona",
          hint: "Aparece na etiqueta da grade",
        }),

        Field({
          label: "Categoria",
          name: "category",
          options: CATEGORIES,
          placeholder: "Escolha a categoria",
        }),

        Field({
          label: "Procedimento",
          name: "procedure",
          placeholder: "Ex.: Dipirona 1 g IV, diluir em 100 ml",
        }),

        h(
          "div",
          { class: "form-row form-row--staff" },

          Field({
            label: "Responsável",
            name: "responsible",
            options: nomesDaEquipe,
            value: nomesDaEquipe[0],
            hint: "Profissional ou turno que executa",
          }),

          h(
            "div",
            { class: "priority" },

            h("span", { class: "priority__label" }, "Prioridade"),

            Segmented({
              label: "Prioridade",
              value: priority,
              items: [
                { value: "normal", label: "Normal" },
                { value: "high", label: "Alta" },
              ],
              onChange: (value: Priority) => {
                priority = value;
              },
            }),
          ),
        ),

        Button({
          label: "✓ Registrar cuidado",
          type: "submit",
          block: true,
        }),
      );

      return {
        title: "Novo cuidado",
        content: [form],
      };
    },
  });
}
