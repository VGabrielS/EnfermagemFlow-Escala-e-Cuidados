import { h } from "../utils/dom.js";

export interface SegmentedItem<T extends string = string> {
  value: T;
  label: string;
  count?: number | null;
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
        class: "segmented__item",
        onClick: () => {
          select(item.value);
          onChange?.(item.value);
        },
      },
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
