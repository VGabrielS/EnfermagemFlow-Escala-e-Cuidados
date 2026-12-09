import { h } from "../utils/dom.js";
import { addCare, getState } from "../store.js";
import { CATEGORIES } from "../data/mock.js";

import type { Category, Patient } from "../data/mock.js";

import { Button } from "../components/button.js";
import { Field } from "../components/fields.js";
import { Segmented } from "../components/segmented.js";
import { closeModal, openModal } from "./modal.js";

// Tipos

type Priority = "normal" | "high";

// Leitos ocupados da ala, em ordem (CC-01, CC-02, ..., CC-10)

const pacientesDaAla = (ward: string): Patient[] =>
  getState()
    .patients.filter((p) => p.ward === ward)
    .sort((a, b) => a.bed.localeCompare(b.bed, "pt-BR", { numeric: true }));

// Modal de novo cuidado

export function openNewCareModal(): void {
  let priority: Priority = "normal";

  // Escolhas guardadas fora do render: o modal pode ser redesenhado sem perdê-las
  let alaEscolhida: string | null = null;
  let pacienteEscolhido: string | null = null;

  openModal({
    size: "md",

    render: () => {
      const onSubmit = async (event: SubmitEvent): Promise<void> => {
        event.preventDefault();

        const form = event.currentTarget as HTMLFormElement;
        const data = new FormData(form);

        const patient = getState().patients.find(
          (p) => p.id === String(data.get("patientId") ?? ""),
        );

        if (!patient) {
          const bedSelect = form.elements.namedItem(
            "patientId",
          ) as HTMLSelectElement | null;
          bedSelect?.reportValidity(); // "Selecione um item da lista"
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

      const ala = alaEscolhida ?? wards[0] ?? "";

      // Leito: só os leitos ocupados da ala escolhida (o valor é o id do paciente)
      const leitoId = "novo-cuidado-leito";
      const leitoSelect = h("select", {
        class: "field__control",
        id: leitoId,
        name: "patientId",
        required: true,
      }) as HTMLSelectElement;

      // Paciente: preenchido sozinho pelo leito escolhido
      const pacienteId = "novo-cuidado-paciente";
      const pacienteInput = h("input", {
        class: "field__control",
        id: pacienteId,
        type: "text",
        readOnly: true,
        tabIndex: -1,
        placeholder: "Escolha o leito",
      }) as HTMLInputElement;

            // Responsável: começa no enfermeiro designado do paciente (a chefe pode trocar)
      const responsavelField = Field({
        label: "Responsável",
        name: "responsible",
        options: nomesDaEquipe,
        value: nomesDaEquipe[0],
        hint: "Começa no enfermeiro designado do leito",
      });
      const responsavelSelect = responsavelField.querySelector("select");

      const mostrarPaciente = (): void => {
        pacienteEscolhido = leitoSelect.value || null;
        const paciente = getState().patients.find(
          (p) => p.id === pacienteEscolhido,
        );
        pacienteInput.value = paciente?.name ?? "";

        // leito com enfermeiro designado que está na lista: já vem escolhido
        if (responsavelSelect && paciente?.nurse && nomesDaEquipe.includes(paciente.nurse)) {
          responsavelSelect.value = paciente.nurse;
        }
      };

      // Monta as opções de leito da ala; mantém o leito escolhido se ele for desta ala
      const preencherLeitos = (ward: string): void => {
        const pacientes = pacientesDaAla(ward);

        leitoSelect.replaceChildren(
          h(
            "option",
            { value: "", disabled: true, hidden: true },
            pacientes.length ? "Escolha o leito" : "Nenhum leito ocupado nesta ala",
          ),
          ...pacientes.map((p) => h("option", { value: p.id }, p.bed)),
        );

        leitoSelect.disabled = pacientes.length === 0;
        leitoSelect.value = pacientes.some((p) => p.id === pacienteEscolhido)
          ? (pacienteEscolhido as string)
          : "";
        mostrarPaciente();
      };

      leitoSelect.addEventListener("change", mostrarPaciente);
      preencherLeitos(ala);

      const alaField = Field({
        label: "Ala",
        name: "ward",
        options: wards,
        value: ala,
      });

      // Trocou a ala: troca a lista de leitos e limpa o paciente
      alaField.querySelector("select")?.addEventListener("change", (event) => {
        alaEscolhida = (event.target as HTMLSelectElement).value;
        pacienteEscolhido = null;
        preencherLeitos(alaEscolhida);
      });

      const form = h(
        "form",
        {
          class: "form",
          onSubmit,
        },

        alaField,

        h(
          "div",
          { class: "form-row" },

          h(
            "div",
            { class: "field" },
            h(
              "label",
              { class: "field__label", htmlFor: leitoId },
              "Leito",
              h("span", { class: "field__required" }, "Obrigatório"),
            ),
            leitoSelect,
          ),

          Field({
            label: "Horário limite",
            name: "time",
            type: "time",
          }),
        ),

        h(
          "div",
          { class: "field" },
          h("label", { class: "field__label", htmlFor: pacienteId }, "Paciente"),
          pacienteInput,
          h("span", { class: "field__hint" }, "Preenchido pelo leito escolhido"),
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

          responsavelField,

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