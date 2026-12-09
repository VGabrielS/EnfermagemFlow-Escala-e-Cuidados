import { h } from "../utils/dom.js";

import {
  getState,
  getVisiblePatients,
  isChief,
  logout,
  toggleTheme,
} from "../store.js";

import type { Patient } from "../data/mock.js";

import { openPatientModal } from "../modals/PatientModal.js";

import { openShiftReportModal } from "../modals/shiftReportModal.js";

import { openWardModal } from "../modals/wardModal.js";

// Lista de alas recolhida ou aberta (lembrada neste navegador)

const KEY_ALAS_RECOLHIDAS = "ef:alas-recolhidas";

let alasRecolhidas = (() => {
  try {
    return localStorage.getItem(KEY_ALAS_RECOLHIDAS) === "1";
  } catch {
    return false;
  }
})();

// Abre ou recolhe sem redesenhar a página: só troca a classe do grupo
function alternarAlas(event: Event): void {
  alasRecolhidas = !alasRecolhidas;

  try {
    localStorage.setItem(KEY_ALAS_RECOLHIDAS, alasRecolhidas ? "1" : "0");
  } catch {
    // armazenamento indisponível: vale só até recarregar a página
  }

  const botao = event.currentTarget as HTMLButtonElement;
  botao.setAttribute("aria-expanded", String(!alasRecolhidas));
  document
    .getElementById("sidebar-alas")
    ?.classList.toggle("is-collapsed", alasRecolhidas);
}

// Tipos

type Route = "aprazamento" | "leitos" | "pacientes" | "relatorios" | "equipe";
type ProtectedRoute = Route;

interface NavItem {
  route: Route;
  label: string;
}

// Itens de navegação

const NAV: NavItem[] = [
  { route: "aprazamento", label: "Aprazamento" },
  { route: "leitos", label: "Lista por leito" },
  { route: "pacientes", label: "Meus pacientes" },
  { route: "equipe", label: "Equipe" },
  { route: "relatorios", label: "Relatórios" },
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
    h("img", { src: `./src/imgs/${route}.svg` }),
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
  const { patients, cares, user, theme, wards } = getState();

  const pendingOf = (patientId: string): number =>
    cares.filter((care) => care.patientId === patientId && !care.done).length;

  const nav = NAV.filter((item) => item.route !== "equipe" || isChief()).map(
    (item) =>
      isChief() && item.route === "pacientes"
        ? { ...item, label: "Pacientes" }
        : item,
  );

  // "Todas as alas": abre ou recolhe a lista de alas logo abaixo, com o total de pendentes
  const allWardsItem = h(
    "button",
    {
      type: "button",
      class: "nav-item nav-item--toggle",
      "aria-expanded": String(!alasRecolhidas),
      "aria-controls": "sidebar-alas",
      onClick: alternarAlas,
    },
    "Todas as alas",
    h(
      "span",
      { class: "nav-item__count" },
      cares.filter((care) => !care.done).length,
    ),
    h("span", { class: "nav-item__chevron", "aria-hidden": "true" }, "▾"),
  );

  const wardItems = wards.map((ward) =>
    h(
      "button",
      { type: "button", class: "nav-item", onClick: () => openWardModal(ward) },
      ward,
      h(
        "span",
        { class: "nav-item__count" },
        patients
          .filter((patient) => patient.ward === ward)
          .reduce((total, patient) => total + pendingOf(patient.id), 0),
      ),
    ),
  );

  const bedItems = getVisiblePatients().map((patient) =>
    patientLink(patient, pendingOf(patient.id)),
  );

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

      h(
        "span",
        { class: "sidebar__brand-name" },
        "Enfermagem ",
        h("span", {}, "Flow"),
      ),

      h("span", { class: "sidebar__tagline" }, "Escala e cuidados"),
    ),

    // Navegação principal

    nav.map((item) => navLink(item, current)),

        // Alas (chefe) ou leitos (enfermeiro)

    h(
      "p",
      { class: "nav-title" },
      isChief() ? "Alas · pendentes" : "Meus leitos · pendentes",
    ),

    isChief()
      ? [
          allWardsItem,
          h(
            "div",
            {
              class: `nav-group${alasRecolhidas ? " is-collapsed" : ""}`,
              id: "sidebar-alas",
            },
            wardItems,
          ),
        ]
      : bedItems,

    h("div", { class: "sidebar__spacer" }),

    // Alternância de tema

    h(
      "button",
      {
        type: "button",
        class: "nav-item btn-mode",
        "aria-pressed": String(theme === "dark"),
        onClick: toggleTheme,
      },
      h("img", {
        src: `${theme === "dark" ? "./src/imgs/sun.svg" : "./src/imgs/dark.svg"}`,
      }),
      theme === "dark" ? "Modo diurno" : "Modo noturno",
    ),

    // Logout

    h(
      "button",
      {
        type: "button",
        class: "nav-item",
        onClick: logout,
      },
      h("img", {
        src: "./src/imgs/logout.svg",
      }),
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
