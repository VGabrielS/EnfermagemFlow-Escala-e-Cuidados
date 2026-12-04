import { h } from "../utils/dom.js";

import { getState, logout, toggleTheme } from "../store.js";

import type { Patient } from "../data/mock.js";

import { openPatientModal } from "../modals/PatientModal.js";

// Tipos

type Route = "aprazamento" | "leitos" | "pacientes";

interface NavItem {
  route: Route;
  label: string;
}

type ProtectedRoute = "aprazamento" | "leitos" | "pacientes";

// Itens de navegação

const NAV: NavItem[] = [
  { route: "aprazamento", label: "Aprazamento" },
  { route: "leitos", label: "Lista por leito" },
  { route: "pacientes", label: "Meus pacientes" },
];

// Link de navegação

const navLink = ({ route, label }: NavItem, current: Route): HTMLElement =>
  h(
    "a",
    {
      class: `nav-item${route === current ? " is-active" : ""}`,
      href: `#/${route}`,
      "aria-current": route === current ? "page" : null,
    },
    label,
  ) as HTMLElement;

// Link do paciente

const patientLink = (patient: Patient, pending: number): HTMLElement =>
  h(
    "button",
    {
      type: "button",
      class: "nav-item",
      onClick: () => openPatientModal(patient.id),
    },

    `${patient.bed} · ${patient.name}`,

    h("span", { class: "nav-item__count" }, pending),
  ) as HTMLElement;

// Menu lateral

export function Sidebar(current: ProtectedRoute): HTMLElement {
  const { patients, cares, user, theme } = getState();

  return h(
    "nav",
    {
      class: "sidebar",
      id: "sidebar",
      "aria-label": "Principal",
    },

    // Identidade visual

    h(
      "div",
      { class: "sidebar__brand" },

      h("span", { class: "sidebar__brand-name" }, "EnfermagemFlow"),

      h("span", { class: "sidebar__tagline" }, "Escala e cuidados"),
    ),

    // Navegação principal

    NAV.map((item) => navLink(item, current)),

    // Lista de leitos

    h("p", { class: "nav-title" }, "Meus leitos · pendentes"),

    patients.map((patient) =>
      patientLink(
        patient,
        cares.filter((care) => care.patientId === patient.id && !care.done)
          .length,
      ),
    ),

    h("div", { class: "sidebar__spacer" }),

    // Alternância de tema

    h(
      "button",
      {
        type: "button",
        class: "nav-item",
        "aria-pressed": String(theme === "dark"),
        onClick: toggleTheme,
      },
      "Modo noturno",
    ),

    // Logout

    h(
      "button",
      {
        type: "button",
        class: "nav-item",
        onClick: logout,
      },
      "Sair",
    ),

    // Informações do usuário

    h(
      "div",
      { class: "sidebar__user" },

      h("span", { class: "sidebar__user-name" }, user?.name),

      h(
        "span",
        { class: "sidebar__user-role" },
        `${user?.role} · Coren ${user?.coren}`,
      ),
    ),
  ) as HTMLElement;
}
