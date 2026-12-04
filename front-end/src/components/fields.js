import { h } from '../utils/dom.js';

let sequence = 0;

export function Field({ label, name, type = 'text', placeholder, required = true, hint, value, options, ...rest }) {
  const id = `field-${++sequence}`;
  const control = options
    ? h(
        'select',
        { class: 'field__control', id, name, required },
        h('option', { value: '', disabled: true, hidden: true, selected: !value }, placeholder),
        options.map((option) => h('option', { value: option, selected: option === value }, option)),
      )
    : h('input', { class: 'field__control', id, name, type, placeholder, required, value, ...rest });

  return h(
    'div',
    { class: 'field' },
    h(
      'label',
      { class: 'field__label', htmlFor: id },
      label,
      required && h('span', { class: 'field__required' }, 'Obrigatório'),
    ),
    control,
    hint && h('span', { class: 'field__hint' }, hint),
  );
}
