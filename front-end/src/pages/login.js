import { h } from '../utils/dom.js';
import { SHIFT } from '../data/mock.js';
import { getState, login } from '../store.js';
import { Button } from '../components/button.js';
import { Field } from '../components/fields.js';

export function LoginPage() {
  const error = h('p', { class: 'field__error', role: 'alert', hidden: true }, 'Coren ou senha inválidos.');

  const onSubmit = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    error.hidden = login(String(data.get('coren')).trim(), String(data.get('password')));
  };

  return h(
    'div',
    { class: 'login' },
    h(
      'aside',
      { class: 'login__panel' },
      h(
        'div',
        {},
        h('p', { class: 'login__brand-name' }, 'EnfermagemFlow'),
        h('p', { class: 'login__tagline' }, 'Escala e cuidados'),
      ),
      h(
        'div',
        { class: 'login__clock' },
        h('p', {}, `${SHIFT.name}, ${SHIFT.window}`),
        h('p', { class: 'login__time' }, getState().now),
        h('p', {}, SHIFT.date),
      ),
      h('p', { class: 'login__notice' }, 'Acesso restrito à equipe de enfermagem. Cada cuidado registrado fica associado ao seu Coren.'),
    ),
    h(
      'main',
      { class: 'login__main' },
      h(
        'form',
        { class: 'login__form', onSubmit },
        h(
          'div',
          {},
          h('h1', { class: 'login__title' }, 'Entrar no plantão'),
          h('p', { class: 'login__subtitle' }, 'Informe seu Coren e a senha do hospital.'),
        ),
        Field({ label: 'Coren', name: 'coren', placeholder: '123456', inputMode: 'numeric', autocomplete: 'username' }),
        Field({ label: 'Senha', name: 'password', type: 'password', autocomplete: 'current-password' }),
        error,
        Button({ label: 'Entrar ›', type: 'submit', block: true }),
        h('p', { class: 'login__help' }, 'Esqueceu a senha? Procure a coordenação de enfermagem.'),
      ),
    ),
  );
}
