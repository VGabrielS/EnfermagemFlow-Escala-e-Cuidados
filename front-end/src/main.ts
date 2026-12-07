
import {
  getState,
  subscribe,
  syncUserFromSession,
} from "./store.js";

import { AppShell } from "./components/appShell.js";
import { closeModal } from "./modals/modal.js";

import { BedListPage } from "./pages/bedList.js";
import { PatientsPage } from "./pages/patients.js";
import { SchedulePage } from "./pages/schedule.js";

import type { ProtectedRoute } from "./types/routes.js";

type PageComponent = () => Node[];

const PAGES: Record<ProtectedRoute, PageComponent> = {
  aprazamento: SchedulePage,
  leitos: BedListPage,
  pacientes: PatientsPage,
};

const currentRoute = (): string =>
  location.hash.replace(/^#\//, "") || "aprazamento";

function redirect(route: ProtectedRoute): void {
  location.hash = `#/${route}`;
}

function render(): void {
  const route = currentRoute();

  // Enquanto não houver autenticação, mantém o HTML original do login.
  if (!getState().user) {
    if (route !== "login") {
      location.hash = "#/login";
    }

    return;
  }

  // Usuário autenticado não permanece na rota de login.
  if (route === "login" || !(route in PAGES)) {
    redirect("aprazamento");
    return;
  }

  const protectedRoute = route as ProtectedRoute;
  const page = PAGES[protectedRoute];

  // Depois da autenticação, substitui a tela de login pelo painel.
  document.body.replaceChildren(
    AppShell(protectedRoute, page()),
  );
}

// Recebe a confirmação do login realizado pelo backend.
window.addEventListener("ef:login", () => {
  syncUserFromSession();

  if (location.hash !== "#/aprazamento") {
    location.hash = "#/aprazamento";
  }
});

// Fecha modal e atualiza a rota.
window.addEventListener("hashchange", () => {
  closeModal();
  render();
});

// Atualiza o painel quando o estado mudar.
subscribe(render);

// Inicialização.
render();
