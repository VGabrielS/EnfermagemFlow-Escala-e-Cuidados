import { h } from "../utils/dom.js";
import { getState, subscribe } from "../store.js";

// Tipos

type ModalSize = "sm" | "md" | "lg" | "xl";

interface ModalView {
  title: string;
  content: Node[];
  onBack?: (() => void) | undefined;
}

interface ModalRenderProps {
  refresh: () => void;
  close: () => void;
}

interface ModalOptions {
  size?: ModalSize;
  render: (props: ModalRenderProps) => ModalView;
}

const { theme } = getState();

// Controle do modal ativo

let dismiss: (() => void) | null = null;

// Fechar modal

export const closeModal = (): void => {
  dismiss?.();
};

// Abrir modal

export function openModal({ size = "md", render }: ModalOptions): void {
  closeModal();

  const opener = document.activeElement as HTMLElement | null;

  const title = h("h2", { id: "modal-title" });

  const body = h("div", { class: "modal__body" });

  let goBack: (() => void) | undefined;

  const back = h(
    "button",
    {
      type: "button",
      class: "modal__back",
      "aria-label": "Voltar",
      onClick: () => goBack?.(),
    },
    h("img", {
      src:
        getState().theme === "dark"
          ? "./src/imgs/voltar.svg"
          : "./src/imgs/voltar-dark.svg",
      alt: "",
    }),
  ) as HTMLButtonElement;

  const close = h(
    "button",
    {
      type: "button",
      class: "modal__close",
      "aria-label": "Fechar",
      onClick: closeModal,
    },
    "✕",
  );

  const dialog = h(
    "div",
    {
      class: `modal modal--${size}`,
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "modal-title",
      tabIndex: -1,
    },
    h(
      "div",
      { class: "modal__header" },
      h("div", { class: "modal__heading" }, back, title),
      close,
    ),
    body,
  );

  const overlay = h(
    "div",
    {
      class: "overlay",
      onMousedown: (event: MouseEvent) => {
        if (event.target === overlay) closeModal();
      },
    },
    dialog,
  );

  const refresh = (): void => {
    const view = render({
      refresh,
      close: closeModal,
    });

    title.textContent = view.title;
    goBack = view.onBack;
    back.hidden = !view.onBack;
    body.replaceChildren(...view.content);
  };

  const onKeydown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") closeModal();
  };

  const unsubscribe = subscribe(refresh);

  dismiss = (): void => {
    unsubscribe();

    document.removeEventListener("keydown", onKeydown);

    document.body.style.overflow = "";

    overlay.remove();

    opener?.focus?.();

    dismiss = null;
  };

  document.addEventListener("keydown", onKeydown);

  document.body.style.overflow = "hidden";

  refresh();

  document.body.append(overlay);

  dialog.focus();
}
