import { h } from "../utils/dom.js";
import { login } from "../store.js";
import { Field, PasswordField } from "../components/fields.js";
import { Footer } from "../components/footer.js";

const brand = (): Node[] => [
  h("span", { class: "signin__blue" }, "Enfermagem") as Node,
  h("span", { class: "signin__red" }, "Flow") as Node,
];

// Relógio em tempo real

function Clock(): HTMLElement {
  const time = h("span", { class: "signin__time" }) as HTMLElement;
  const date = h("span", {}) as HTMLElement;

  const update = (): void => {
    const now = new Date();
    time.textContent = now.toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });
    date.textContent = now.toLocaleDateString("pt-BR", { dateStyle: "full" });
  };

  update();

  const timer = window.setInterval(() => {
    // para o relógio quando a tela de login sai
    if (!time.isConnected) window.clearInterval(timer);
    else update();
  }, 1000);

  return h("div", { class: "signin__clock" }, time, date) as HTMLElement;
}

// Página de login

export function LoginPage(): HTMLElement {
  const error = h(
    "p",
    { class: "field__error", role: "alert", hidden: true },
    "Coren ou senha inválidos.",
  ) as HTMLParagraphElement;

  const onSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();

    const data = new FormData(event.currentTarget as HTMLFormElement);
    const coren = String(data.get("coren")).trim();
    const password = String(data.get("password"));

    error.hidden = true;

    const message = await login(coren, password);

    if (message) {
      error.textContent = message;
      error.hidden = false;
    }
  };

  return h(
    "div",
    { class: "signin" },

    h(
      "main",
      { class: "signin__split" },

      h(
        "section",
        { class: "signin__photo" },
        h(
          "header",
          { class: "signin__brand" },
          h(
            "div",
            { class: "signin__logo" },
            h("img", {
              class: "signin__img",
              src: "./src/imgs/logo.jpg",
              alt: "",
            }),
          ),

          h(
            "div",
            {},
            h("p", { class: "signin__name" }, brand()),
            h(
              "p",
              { class: "signin__slogan" },
              "Cuidado organizado. Paciente seguro.",
            ),
          ),
        ),
        Clock(),
      ),

      h(
        "section",
        { class: "signin__side" },
        h(
          "div",
          { class: "signin__card" },
          h("h1", {}, "Gestão de Cuidados"),
          h(
            "p",
            {},
            "Informe os seus dados para acessar as atividades do plantão.",
          ),

          h(
            "form",
            { onSubmit },
            h(
              "div",
              { class: "signin__field" },
              Field({
                label: "Coren ",
                name: "coren",
                placeholder: "Digite seu Coren",
                autocomplete: "username",
                required: true,
              }),
            ),
            PasswordField({
              label: "Senha",
              name: "password",
              placeholder: "Digite sua senha",
              autocomplete: "current-password",
              required: true,
            }),
            error,
            h("button", { type: "submit", class: "signin__submit" }, "Entrar"),
          ),

          h("div", { class: "or-divider" }, h("span", {}, "🩺🩸💉")),

          h(
            "p",
            { class: "signin__help" },
            "Em caso de dificuldades, procure a coordenação de enfermagem.",
          ),

          h(
            "div",
            { class: "login-footer" },
            h(
              "span",
              { class: "footer-brand" },
              h("span", { class: "text-blue" }, "Enfermagem"),
              h("span", { class: "text-red" }, "Flow"),
            ),
            h("div", { class: "divider-small" }, ""),
            h(
              "span",
              { class: "footer-slogan" },
              "Juntos por um",
              h("br", {}),
              "cuidado seguro",
            ),
          ),
        ),
      ),
    ),
    Footer(),
  ) as HTMLElement;
}
