import { h } from '../utils/dom.js';
import { subscribe } from '../store.js';

let dismiss = null;

export const closeModal = () => dismiss?.();

export function openModal({ size = 'md', render }) {
  closeModal();

  const opener = document.activeElement;
  const title = h('h2', { id: 'modal-title' });
  const body = h('div', { class: 'modal__body' });
  const close = h('button', { type: 'button', class: 'modal__close', 'aria-label': 'Fechar', onClick: closeModal }, '✕');
  const dialog = h(
    'div',
    { class: `modal modal--${size}`, role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'modal-title', tabIndex: -1 },
    h('div', { class: 'modal__header' }, title, close),
    body,
  );
  const overlay = h('div', { class: 'overlay', onMousedown: (event) => event.target === overlay && closeModal() }, dialog);

  const refresh = () => {
    const view = render({ refresh, close: closeModal });
    title.textContent = view.title;
    body.replaceChildren(...view.content);
  };
  const onKeydown = (event) => event.key === 'Escape' && closeModal();
  const unsubscribe = subscribe(refresh);

  dismiss = () => {
    unsubscribe();
    document.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = '';
    overlay.remove();
    opener?.focus?.();
    dismiss = null;
  };

  document.addEventListener('keydown', onKeydown);
  document.body.style.overflow = 'hidden';
  refresh();
  document.body.append(overlay);
  dialog.focus();
}
