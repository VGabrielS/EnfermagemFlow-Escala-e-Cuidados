import { h } from '../utils/dom.js';

export const DoseTime = (time, isNext) => h('span', { class: `dose${isNext ? ' dose--next' : ''}` }, time);
