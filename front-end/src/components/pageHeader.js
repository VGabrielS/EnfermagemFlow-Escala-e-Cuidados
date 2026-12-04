import { h } from '../utils/dom.js';
import { Button } from './button.js';
import { openNewCareModal } from '../modals/newCareModal.js';

export const PageHeader = (title, subtitle) =>
  h(
    'header',
    { class: 'page-header' },
    h('div', {}, h('h1', { class: 'page-header__title' }, title), h('p', { class: 'page-header__subtitle' }, subtitle)),
    Button({ label: '+ Registrar cuidado', onClick: openNewCareModal }),
  );
