import { h } from '../utils/dom.js';
import { shiftOffset } from '../utils/time.js';
import { careVisual } from '../utils/care.js';

const END_ANCHOR_HOURS = 10.5;

export function CareChip(care, now, onOpen) {
  const visual = careVisual(care, now);
  const hours = shiftOffset(care.time) / 60;
  return h(
    'button',
    {
      type: 'button',
      class: `care-chip care-chip--${visual}${hours >= END_ANCHOR_HOURS ? ' care-chip--end' : ''}`,
      style: `--h:${hours}`,
      'aria-label': `${care.title}, ${care.time}, ${care.responsible}`,
      onClick: () => onOpen(care),
    },
    h('span', { class: `dot dot--${visual}` }),
    h(
      'span',
      {},
      h('span', { class: 'care-chip__title' }, care.title),
      h('span', { class: 'care-chip__meta' }, `${care.time} · ${care.responsible}`),
    ),
  );
}
