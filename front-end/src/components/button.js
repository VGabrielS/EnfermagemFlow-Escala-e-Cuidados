import { h } from '../utils/dom.js';

export const Button = ({ label, variant = 'primary', block = false, ...props }) =>
  h('button', { type: 'button', class: `btn btn--${variant}${block ? ' btn--block' : ''}`, ...props }, label);
