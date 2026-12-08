import { h } from "../utils/dom.js";

interface BaseFieldProps {
  label: string;
  name: string;
  placeholder?: string;
  required?: boolean;
  hint?: string;
  value?: string;
  autocomplete?: string;
}

interface InputFieldProps extends BaseFieldProps {
  type?: string;
  onInput?: (event: Event) => void;
  inputMode?:
    | "none"
    | "text"
    | "decimal"
    | "numeric"
    | "tel"
    | "search"
    | "email"
    | "url";
  options?: never;
}

interface SelectFieldProps extends BaseFieldProps {
  options: readonly string[];
  type?: never;
}

type FieldProps = InputFieldProps | SelectFieldProps;

let sequence = 0;

// função qque cria input ou select
export function Field({
  label,
  name,
  type = "text",
  placeholder,
  required = true,
  hint,
  value,
  options,
  ...rest
}: FieldProps): HTMLDivElement {
  const id = `field-${++sequence}`;
  const control = options
    ? h(
        "select",
        { class: "field__control", id, name, required },
        h(
          "option",
          { value: "", disabled: true, hidden: true, selected: !value },
          placeholder ?? "Selecione uma opção",
        ),
        options.map((option) =>
          h("option", { value: option, selected: option === value }, option),
        ),
      )
    : h("input", {
        class: "field__control",
        id,
        name,
        type,
        placeholder,
        required,
        value,
        ...rest,
      });

  return h(
    "div",
    { class: "field" },
    h(
      "label",
      { class: "field__label", htmlFor: id },
      label,
      required && h("span", { class: "field__required" }, "Obrigatório"),
    ),
    control,
    hint && h("span", { class: "field__hint" }, hint),
  ) as HTMLDivElement;
}

// Campo de senha com opção de mostrar/ocultar
export function PasswordField({
  label,
  name,
  placeholder,
  required = true,
  hint,
  value,
  autocomplete,
}: BaseFieldProps): HTMLDivElement {
  const id = `field-${++sequence}`;

  const input = h("input", {
    class: "field__control",
    id,
    name,
    type: "password",
    placeholder,
    required,
    value,
    autocomplete,
  }) as HTMLInputElement;

  const icon = h("img", {
    src: "./src/imgs/olho-fechado.svg",
    alt: "",
  }) as HTMLImageElement;

  const toggle = h(
    "button",
    {
      type: "button",
      class: "signin__eye",
      "aria-label": "Mostrar senha",
      onClick: () => {
        const show = input.type === "password";

        input.type = show ? "text" : "password";

        icon.src = `./src/imgs/${show ? "olho" : "olho-fechado"}.svg`;

        toggle.setAttribute(
          "aria-label",
          show ? "Ocultar senha" : "Mostrar senha",
        );
      },
    },
    icon,
  );

  return h(
    "div",
    { class: "field" },
    h(
      "label",
      { class: "field__label", htmlFor: id },
      label,
      required && h("span", { class: "field__required" }, "Obrigatório"),
    ),
    h("div", { class: "signin__password" }, input, toggle),
    hint && h("span", { class: "field__hint" }, hint),
  ) as HTMLDivElement;
}
