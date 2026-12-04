import { h } from '../utils/dom.js';
import { getState, logout, toggleTheme } from '../store.js';
import { SHIFT } from '../data/mock.js';
import { openPatientModal } from '../modals/patientModal.js';

const NAV = [
  { route: 'aprazamento', label: 'Aprazamento' },
  { route: 'leitos', label: 'Lista por leito' },
  { route: 'pacientes', label: 'Meus pacientes' },
];

const navLink = ({ route, label }, current) =>
  h(
    'a',
    {
      class: `nav-item${route === current ? ' is-active' : ''}`,
      href: `#/${route}`,
      'aria-current': route === current ? 'page' : null,
    },
    label,
  );

const patientLink = (patient, pending) =>
  h(
    'button',
    { type: 'button', class: 'nav-item', onClick: () => openPatientModal(patient.id) },
    `${patient.bed} · ${patient.name}`,
    h('span', { class: 'nav-item__count' }, pending),
  );

export function Sidebar(current) {
  const { patients, cares, user, theme } = getState();

  return h(
    'nav',
    { class: 'sidebar', id: 'sidebar', 'aria-label': 'Principal' },
    h(
      'div',
      { class: 'sidebar__brand' },
      h('span', { class: 'sidebar__brand-name' }, 'EnfermagemFlow'),
      h('span', { class: 'sidebar__tagline' }, 'Escala e cuidados'),
    ),
    NAV.map((item) => navLink(item, current)),
    h('p', { class: 'nav-title' }, 'Meus leitos · pendentes'),
    patients.map((patient) =>
      patientLink(patient, cares.filter((c) => c.patientId === patient.id && !c.done).length),
    ),
    h('div', { class: 'sidebar__spacer' }),
    h(
      'button',
      { type: 'button', class: 'nav-item', 'aria-pressed': String(theme === 'dark'), onClick: toggleTheme },
      'Modo noturno',
    ),
    h('button', { type: 'button', class: 'nav-item', onClick: logout }, 'Sair'),
    h(
      'div',
      { class: 'sidebar__user' },
      h('span', { class: 'sidebar__user-name' }, user.name),
      h('span', { class: 'sidebar__user-role' }, `${user.role} · Coren ${user.coren}`),
    ),
  );
}
