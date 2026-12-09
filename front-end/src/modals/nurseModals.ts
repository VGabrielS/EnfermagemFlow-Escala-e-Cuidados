import { h } from "../utils/dom.js";

import { createNurse, getState, removeNurse } from "../store.js";
import { Button } from "../components/button.js";
import { Field } from "../components/fields.js";
import { closeModal, openModal } from "./modal.js";
import type { EnfermeiroAPI } from "../mappers.js";

const UFS = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA",
  "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO",
];

// Cadastrar enfermeiro

interface Criado {
  name: string;
  coren: string;
  password: string;
}

// Depois de cadastrar: a senha provisória aparece uma única vez
function PasswordView(criado: Criado): Node[] {
  const copiar = h("button", {
    type: "button",
    class: "btn btn--secondary",
    onClick: async () => {
      try {
        await navigator.clipboard.writeText(criado.password);
        copiar.textContent = "✓ Copiada";
      } catch {
        copiar.textContent = "Copie manualmente";
      }
    },
  }, "Copiar senha") as HTMLButtonElement;

  return [
    h(
      "div",
      { class: "nurse-created" },
      h(
        "p",
        {},
        `${criado.name} foi cadastrado(a). Para entrar, use o Coren ${criado.coren} e a senha provisória abaixo.`,
      ),
      h(
        "div",
        { class: "nurse-created__password" },
        h("code", { class: "nurse-created__code" }, criado.password),
        copiar,
      ),
      h(
        "p",
        { class: "nurse-created__warning", role: "note" },
        "Anote ou copie agora: esta senha não aparece de novo. No primeiro acesso, o sistema pede para trocá-la.",
      ),
      Button({ label: "Concluir", block: true, onClick: closeModal }),
    ),
  ];
}

export function openNewNurseModal(): void {
  // Fica fora do render: o modal é redesenhado quando os dados recarregam
  let criado: Criado | null = null;

  openModal({
    size: "lg",
    render: ({ refresh }) => {
      if (criado) {
        return { title: "Enfermeiro cadastrado", content: PasswordView(criado) };
      }

      const error = h("p", {
        class: "field__error",
        role: "alert",
      }) as HTMLElement;

      const onSubmit = async (event: SubmitEvent): Promise<void> => {
        event.preventDefault();
        const form = event.currentTarget as HTMLFormElement;
        const data = new FormData(form);
        const get = (key: string) => String(data.get(key) ?? "").trim();

        const nurse = {
          name: get("name"),
          coren: get("coren"),
          uf: get("uf"),
          email: get("email"),
          ward: get("ward"),
        };

        if (Object.values(nurse).some((v) => !v)) {
          error.textContent = "Preencha todos os campos.";
          return;
        }
        if (!/^\d{4,20}$/.test(nurse.coren)) {
          error.textContent = "O Coren deve ter só números (de 4 a 20 dígitos).";
          return;
        }

        const botao = form.querySelector<HTMLButtonElement>('button[type="submit"]');
        if (botao) {
          botao.disabled = true;
          botao.textContent = "Cadastrando…";
        }
        error.textContent = "";

        const resultado = await createNurse(nurse);

        if (!resultado.ok) {
          error.textContent = resultado.error;
          if (botao) {
            botao.disabled = false;
            botao.textContent = "✓ Cadastrar enfermeiro";
          }
          return;
        }

        // Troca o formulário pela senha provisória
        criado = resultado;
        refresh();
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
                options: UFS,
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
              options: getState().wards,
              value: getState().wards[0] ?? "",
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

// Excluir enfermeiro

export function openRemoveNurseModal(nurse: EnfermeiroAPI): void {
  openModal({
    size: "lg",
    render: () => {
      const beds = getState()
        .patients.filter((p) => p.nurse === nurse.nome)
        .map((p) => p.bed);

      return {
        title: "Excluir enfermeiro",
        content: [
          h(
            "p",
            {},
            `${nurse.nome} perde o acesso ao EnfermagemFlow.` +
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
              onClick: async (event: MouseEvent) => {
                const botao = event.currentTarget as HTMLButtonElement;
                botao.disabled = true;
                botao.textContent = "Excluindo…";
                const ok = await removeNurse(nurse.id);
                if (ok) closeModal();
                else {
                  botao.disabled = false;
                  botao.textContent = "✕ Excluir";
                }
              },
            }),
          ),
        ],
      };
    },
  });
}