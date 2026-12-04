import { getState, subscribe } from "./store.js";

import { AppShell } from "./components/appShell.js";
import { closeModal } from "./modals/modal.js";

import { BedListPage } from "./pages/bedList.js";
import { LoginPage } from "./pages/login.js";
import { PatientsPage } from "./pages/patients.js";
import { SchedulePage } from "./pages/schedule.js";

import type { AppRoute, ProtectedRoute } from "./types/routes.js";

// Tipos

type PageComponent = () => Node[];

// Páginas disponíveis

const PAGES: Record<ProtectedRoute, PageComponent> = {
  aprazamento: SchedulePage,
  leitos: BedListPage,
  pacientes: PatientsPage,
};

// Elemento principal da aplicação

const root = document.getElementById("app");

if (!root) {
  throw new Error("Elemento #app não encontrado no HTML.");
}

// Identifica a rota atual

const currentRoute = (): string =>
  location.hash.replace(/^#\//, "") || "aprazamento";

// Redirecionamento

function redirect(route: AppRoute): void {
  location.hash = `#/${route}`;
}

// Renderização da aplicação

function render(): void {
  const route = currentRoute();

  // Verifica autenticação

  if (!getState().user) {
    if (route !== "login") {
      redirect("login");
      return;
    }

    root?.replaceChildren(LoginPage());
    return;
  }

  // Verifica se a rota existe

  if (!(route in PAGES)) {
    redirect("aprazamento");
    return;
  }

  // Identifica a página selecionada

  const protectedRoute = route as ProtectedRoute;

  const page = PAGES[protectedRoute];

  // Renderiza a aplicação

  root?.replaceChildren(AppShell(protectedRoute, page()));
}

// Fecha modal e atualiza a página quando a rota mudar

window.addEventListener("hashchange", () => {
  closeModal();
  render();
});

// Inscrição nas mudanças de estado

subscribe(render);

// Inicialização

render();
