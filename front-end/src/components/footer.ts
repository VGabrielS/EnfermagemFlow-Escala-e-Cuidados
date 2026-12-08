import { h } from "../utils/dom.js";

// Componente

export const Footer = (): HTMLElement =>
  h(
    "footer",
    { class: "global-footer" },

    h(
      "div",
      { class: "footer-left" },

      h(
        "div",
        { class: "footer-logo-gray" },

        h("img", {
          src: "./src/imgs/logo.jpg",
          alt: "EnfermagemFlow",
        }),
      ),

      h("span", { class: "footer-name" }, "Enfermagem", h("em", {}, "Flow")),
    ),

    h(
      "div",
      { class: "footer-right" },
      "© 2026 EnfermagemFlow - Sistema de Gestão de Enfermagem | Integrando cuidado e segurança.",
    ),
  ) as HTMLElement;
