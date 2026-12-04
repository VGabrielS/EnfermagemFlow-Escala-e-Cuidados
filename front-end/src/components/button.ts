import { h } from "../utils/dom.js";

interface ButtonProps {
  label: string;
  variant?: "primary" | "secondary" | "danger" | "outline" | "ghost";
  block?: boolean;
  [key: string]: any;
}

// cria button
export const Button = ({
  label,
  variant = "primary",
  block = false,
  ...props
}: ButtonProps): HTMLButtonElement =>
  h(
    "button",
    {
      type: "button",
      class: `btn btn--${variant}${block ? " btn--block" : ""}`,
      ...props,
    },
    label,
  ) as HTMLButtonElement;
