import { getState, isChief, iniciarSessao, subscribe } from "./store.js";
import { AppShell } from "./components/appShell.js";
import { closeModal } from "./modals/modal.js";

import { BedListPage } from "./pages/bedList.js";
import { LoginPage } from "./pages/login.js";
import { PatientsPage } from "./pages/patients.js";
import { SchedulePage } from "./pages/schedule.js";
import { ReportsPage } from "./pages/reports.js";
import { TeamPage } from "./pages/team.js";

import type { AppRoute, ProtectedRoute } from "./types/routes.js";

// Tipos

type PageComponent = () => Node[];

// Páginas disponíveis

const PAGES: Record<ProtectedRoute, PageComponent> = {
  aprazamento: SchedulePage,
  leitos: BedListPage,
  pacientes: PatientsPage,
  relatorios: ReportsPage,
  equipe: TeamPage,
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

  if (!(route in PAGES) || (route === "equipe" && !isChief())) {
    redirect("aprazamento");
    return;
  }

  // Identifica a página selecionada

  const protectedRoute = route as ProtectedRoute;

  const page = PAGES[protectedRoute];

  // Renderiza a aplicação

  // Guarda a rolagem para não voltar ao topo a cada atualização
  const scrollY = window.scrollY;
  const scrollGrade = document.querySelector(".schedule")?.scrollLeft ?? 0;

  root?.replaceChildren(AppShell(protectedRoute, page()));

  window.scrollTo(0, scrollY);
  const grade = document.querySelector(".schedule");
  if (grade) grade.scrollLeft = scrollGrade;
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
void iniciarSessao();
