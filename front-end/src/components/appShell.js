import { h } from '../utils/dom.js';
import { Sidebar } from './sidebar.js';

export function AppShell(route, content) {
  const toggle = h(
    'button',
    { type: 'button', class: 'menu-toggle', 'aria-controls': 'sidebar', 'aria-expanded': 'false', onClick: () => setOpen(!app.classList.contains('is-menu-open')) },
    'Menu',
  );

  const setOpen = (open) => {
    app.classList.toggle('is-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
  };

  const app = h(
    'div',
    { class: 'app' },
    h('header', { class: 'topbar' }, h('span', { class: 'topbar__brand' }, 'EnfermagemFlow'), toggle),
    Sidebar(route),
    h('div', { class: 'backdrop', onClick: () => setOpen(false) }),
    h('main', { class: 'content' }, content),
  );

  return app;
}
