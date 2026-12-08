import { h } from "../utils/dom.js";

import { getState, login } from "../store.js";

import { Button } from "../components/button.js";
import { Field } from "../components/fields.js";

// Página de login

export function LoginPage(): HTMLElement {
  // Mensagem de erro

  const error = h(
    "p",
    {
      class: "field__error",
      role: "alert",
      hidden: true,
    },
    "Coren ou senha inválidos.",
  ) as HTMLParagraphElement;

  // Envio do formulário

  const onSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();

    const form = event.currentTarget as HTMLFormElement;
    const data = new FormData(form);

    const coren = String(data.get("coren")).trim();
    const password = String(data.get("password"));

    const mensagem = await login(coren, password);

    if (mensagem) {
      error.textContent = mensagem;
      error.hidden = false;
    } else {
      error.hidden = true;
    }
  };

  return h(
    "div",
    { class: "login" },

    // Painel lateral

    h(
      "aside",
      { class: "login__panel" },

      h(
        "div",
        {},

        h(
          "p",
          { class: "login__brand-name" },
          "Enfermagem",
          h("span", {}, "Flow"),
        ),

        h("p", { class: "login__tagline" }, "Escala e cuidados"),
      ),

      // Relógio do plantão

      h(
        "div",
        { class: "login__clock" },

        h("p", {}, `${getState().shift.name}, ${getState().shift.window}`),

        h("p", { class: "login__time" }, getState().now),

        h("p", {}, getState().shift.date),
      ),

      h(
        "p",
        { class: "login__notice" },
        "Acesso restrito à equipe de enfermagem. Cada cuidado registrado fica associado ao seu Coren.",
      ),
    ),

    // Formulário de login

    h(
      "main",
      { class: "login__main" },

      h(
        "form",
        {
          class: "login__form",
          onSubmit,
        },

        h(
          "div",
          {},

          h("h1", { class: "login__title" }, "Entrar no plantão"),

          h(
            "p",
            { class: "login__subtitle" },
            "Informe seu Coren e a senha do hospital.",
          ),
        ),

        // Campo Coren

        Field({
          label: "Coren",
          name: "coren",
          placeholder: "123456",
          autocomplete: "username",
          inputMode: "numeric",
        }),

        // Campo senha

        Field({
          label: "Senha",
          name: "password",
          type: "password",
          autocomplete: "current-password",
        }),

        error,

        // Botão entrar

        Button({
          label: "Entrar ›",
          type: "submit",
          block: true,
        }),

        h(
          "p",
          { class: "login__help" },
          "Esqueceu a senha? Procure a coordenação de enfermagem.",
        ),
      ),
    ),
  ) as HTMLElement;
}
