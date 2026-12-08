import { h } from "../utils/dom.js";
import { Sidebar } from "./sidebar.js";
import { getState } from "../store.js";
import type { ProtectedRoute } from "../types/routes.js";

// Estrutura principal da aplicação

export function AppShell(route: ProtectedRoute, content: Node[]): HTMLElement {
  // Controle do menu lateral

  let app: HTMLElement;

  const toggle = h("button", {
    type: "button",
    class: "menu-toggle",
    "aria-label": "Menu",
    "aria-controls": "sidebar",
    "aria-expanded": "false",
    onClick: () => setOpen(!app.classList.contains("is-menu-open")),
  }) as HTMLButtonElement;

  // Abre ou fecha o menu

  const setOpen = (open: boolean): void => {
    app.classList.toggle("is-menu-open", open);

    toggle.setAttribute("aria-expanded", String(open));
  };

  // Montagem da aplicação

  app = h(
    "div",
    { class: "app" },

    h(
      "header",
      { class: "topbar" },

      h(
        "span",
        { class: "topbar__brand" },
        "Enfermagem",
        h("span", {}, "Flow"),
      ),

      toggle,
    ),

    Sidebar(route),

    h("div", {
      class: "backdrop",
      onClick: () => setOpen(false),
    }),

    h(
      "main",
      { class: "content" },
      getState().notice
        ? h("p", { class: "app-notice", role: "status" }, getState().notice)
        : null,
      content,
    ),
  ) as HTMLElement;

  return app;
}
