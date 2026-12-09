import { h } from "../utils/dom.js";

export interface SegmentedItem<T extends string = string> {
  value: T;
  label: string;
  count?: number | null;
  dot?: string; // bolinha de cor antes do texto (ex.: estado do cuidado)
}

export interface SegmentedProps<T extends string = string> {
  items: readonly SegmentedItem<T>[];
  value: T;
  onChange?: (value: T) => void;
  label: string;
  block?: boolean;
}

export function Segmented<T extends string>({
  items,
  value,
  onChange,
  label,
  block = false,
}: SegmentedProps<T>) {
  const select = (selected: T): void =>
    buttons.forEach((button, index) =>
      button.setAttribute(
        "aria-pressed",
        String(items[index]?.value === selected),
      ),
    );

  const buttons = items.map((item) =>
    h(
      "button",
      {
        type: "button",
        class: `segmented__item${item.dot ? ` segmented__item--${item.dot}` : ""}`,
        onClick: () => {
          select(item.value);
          onChange?.(item.value);
        },
      },
      // bolinha, nome e contagem: nessa ordem
      item.dot && h("span", { class: `dot dot--${item.dot}`, "aria-hidden": "true" }),
      item.label,
      item.count != null &&
        h("span", { class: "segmented__count" }, item.count),
    ),
  );

  select(value);
  return h(
    "div",
    {
      class: `segmented${block ? " segmented--block" : ""}`,
      role: "group",
      "aria-label": label,
    },
    buttons,
  );
}