import { h } from "../utils/dom.js";
import { Button } from "./button.js";

export const PAGE_SIZE = 10; // leitos por página

export interface PageSlice<T> {
  items: T[];
  page: number; // página válida (ajustada se a lista diminuiu)
  totalPages: number;
  first: number; // posição do primeiro item da página (1 = primeiro)
  last: number;
  total: number;
}

// Recorta a página pedida; se a lista diminuiu (filtro, atualização), cai na última que existe
export function paginate<T>(all: readonly T[], page: number, size = PAGE_SIZE): PageSlice<T> {
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * size;
  const items = all.slice(start, start + size);

  return {
    items,
    page: current,
    totalPages,
    first: total ? start + 1 : 0,
    last: start + items.length,
    total,
  };
}

interface PaginationProps {
  slice: PageSlice<unknown>;
  label: string; // "leitos"
  onChange: (page: number) => void;
}

// "‹ Anterior · Leitos 11–20 de 40 · Página 2 de 4 · Próxima ›" (some com uma página só)
export function Pagination({ slice, label, onChange }: PaginationProps): HTMLElement | null {
  if (slice.totalPages <= 1) return null;

  return h(
    "nav",
    { class: "pagination", "aria-label": `Páginas de ${label}` },

    Button({
      label: "‹ Anterior",
      variant: "secondary",
      disabled: slice.page === 1,
      onClick: () => onChange(slice.page - 1),
    }),

    h(
      "span",
      { class: "pagination__info", "aria-live": "polite" },
      `${label[0]!.toUpperCase()}${label.slice(1)} ${slice.first}–${slice.last} de ${slice.total}`,
      h("span", { class: "pagination__pages" }, ` · Página ${slice.page} de ${slice.totalPages}`),
    ),

    Button({
      label: "Próxima ›",
      variant: "secondary",
      disabled: slice.page === slice.totalPages,
      onClick: () => onChange(slice.page + 1),
    }),
  ) as HTMLElement;
}