import { h } from '../utils/dom.js';

export const TagList = (labels) =>
  h('div', { class: 'tag-list' }, labels.map((label) => h('span', { class: 'tag' }, label)));
