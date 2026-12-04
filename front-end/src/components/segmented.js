import { h } from '../utils/dom.js';

export function Segmented({ items, value, onChange, label, block = false }) {
  const select = (selected) =>
    buttons.forEach((button, index) => button.setAttribute('aria-pressed', String(items[index].value === selected)));

  const buttons = items.map((item) =>
    h(
      'button',
      {
        type: 'button',
        class: 'segmented__item',
        onClick: () => {
          select(item.value);
          onChange?.(item.value);
        },
      },
      item.label,
      item.count != null && h('span', { class: 'segmented__count' }, item.count),
    ),
  );

  select(value);
  return h('div', { class: `segmented${block ? ' segmented--block' : ''}`, role: 'group', 'aria-label': label }, buttons);
}
