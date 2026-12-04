type Child = Node | string | number | boolean | null | undefined | Child[];

type Props = Record<string, any>;

// função que cria elementos/tags html e suas propriedades
export function h(
  tag: string,
  props: Props = {},
  ...children: Child[]
): HTMLElement {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;

    if (key === "class") {
      el.className = value;
    } else if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key in el) {
      (el as any)[key] = value;
    } else {
      el.setAttribute(key, value === true ? "" : String(value));
    }
  }

  const appendChildren = (items: Child[]): void => {
    for (const child of items) {
      if (child == null || child === false) continue;

      if (Array.isArray(child)) {
        appendChildren(child);
      } else if (child instanceof Node) {
        el.append(child);
      } else {
        el.append(String(child));
      }
    }
  };

  appendChildren(children);

  return el;
}

// função que monta textos em singular ou plural automaticamente
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}
