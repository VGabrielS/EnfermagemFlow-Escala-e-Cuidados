import { h } from "../utils/dom.js";
import { WARDS } from "../data/mock.js";
import { addNurse, getState, removeNurse } from "../store.js";
import { Button } from "../components/button.js";
import { Field } from "../components/fields.js";
import { closeModal, openModal } from "./modal.js";
import type { AppUser } from "../types/user.js";

export function openNewNurseModal(): void {
  openModal({
    size: "lg",
    render: () => {
      const error = h("p", {
        class: "field__error",
        role: "alert",
      }) as HTMLElement;

      const onSubmit = (event: SubmitEvent): void => {
        event.preventDefault();
        const data = new FormData(event.currentTarget as HTMLFormElement);
        const get = (key: string) => String(data.get(key) ?? "").trim();

        const nurse = {
          name: get("name"),
          coren: get("coren"),
          uf: get("uf"),
          email: get("email"),
          ward: get("ward"),
        };

        if (
          Object.values(nurse).some((v) => !v) ||
          !/^\d{4,}$/.test(nurse.coren)
        ) {
          error.textContent =
            "Preencha todos os campos. O Coren deve ter só números.";
          return;
        }

        if (
          getState().users.some((u) => u.name === nurse.name) ||
          !addNurse(nurse)
        ) {
          error.textContent = "Já existe um cadastro com esse nome ou Coren.";
          return;
        }

        closeModal();
      };

      return {
        title: "Cadastrar enfermeiro",
        content: [
          h(
            "form",
            { class: "nurse-form", onSubmit },
            h(
              "p",
              { class: "nurse-form__intro" },
              "Preencha os dados para liberar o acesso do enfermeiro.",
            ),
            Field({
              label: "Nome completo",
              name: "name",
              placeholder: "Enf. Carla Mota",
            }),
            h(
              "div",
              { class: "nurse-form__row" },
              Field({
                label: "Coren",
                name: "coren",
                inputMode: "numeric",
                placeholder: "123456",
              }),
              Field({
                label: "UF",
                name: "uf",
                options: ["CE", "SP", "RJ", "PE", "PI", "RN"],
                value: "CE",
              }),
            ),
            Field({
              label: "E-mail institucional",
              name: "email",
              type: "email",
              placeholder: "carla.mota@einstein.br",
            }),
            Field({
              label: "Ala de lotação",
              name: "ward",
              options: WARDS,
              value: WARDS[0]!,
            }),
            error,
            Button({
              label: "✓ Cadastrar enfermeiro",
              type: "submit",
              block: true,
            }),
          ),
        ],
      };
    },
  });
}

export function openRemoveNurseModal(nurse: AppUser): void {
  openModal({
    size: "lg",
    render: () => {
      const beds = getState()
        .patients.filter((p) => p.nurse === nurse.name)
        .map((p) => p.bed);

      return {
        title: "Excluir enfermeiro",
        content: [
          h(
            "p",
            {},
            `${nurse.name} perde o acesso ao EnfermagemFlow.` +
              (beds.length
                ? ` Leitos que ficam sem enfermeiro: ${beds.join(", ")}.`
                : ""),
          ),
          h(
            "div",
            { class: "history-form__actions" },
            Button({
              label: "Cancelar",
              variant: "secondary",
              onClick: closeModal,
            }),
            Button({
              label: "✕ Excluir",
              onClick: () => {
                removeNurse(nurse.coren);
                closeModal();
              },
            }),
          ),
        ],
      };
    },
  });
}
