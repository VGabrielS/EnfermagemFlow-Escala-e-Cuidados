import { getState, subscribe } from './store.js';
import { AppShell } from './components/appShell.js';
import { closeModal } from './modals/modal.js';
import { BedListPage } from './pages/bedList.js';
import { LoginPage } from './pages/login.js';
import { PatientsPage } from './pages/patients.js';
import { SchedulePage } from './pages/schedule.js';

const PAGES = { aprazamento: SchedulePage, leitos: BedListPage, pacientes: PatientsPage };
const root = document.getElementById('app');

const currentRoute = () => location.hash.replace(/^#\//, '') || 'aprazamento';

function redirect(route) {
  location.hash = `#/${route}`;
}

function render() {
  const route = currentRoute();

  if (!getState().user) {
    if (route !== 'login') return redirect('login');
    return root.replaceChildren(LoginPage());
  }

  if (!PAGES[route]) return redirect('aprazamento');
  root.replaceChildren(AppShell(route, PAGES[route]()));
}

window.addEventListener('hashchange', () => {
  closeModal();
  render();
});
subscribe(render);
render();
