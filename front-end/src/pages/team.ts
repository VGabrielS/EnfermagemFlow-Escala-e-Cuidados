import { h } from "../utils/dom.js";
import { SHIFT } from "../data/mock.js";
import { getState } from "../store.js";
import { careState, hasLate, caresOf } from "../utils/care.js";
import { Button } from "../components/button.js";
import { PageHeader } from "../components/pageHeader.js";
import {
  openNewNurseModal,
  openRemoveNurseModal,
} from "../modals/nurseModals.js";
import type { AppUser } from "../types/user.js";

function NurseRow(nurse: AppUser): HTMLElement {
  const { patients, cares, now } = getState();
  const own = patients.filter((p) => p.nurse === nurse.name);
  const ownCares = own.flatMap((p) => caresOf(cares, p.id));
  const late = ownCares.filter((c) => careState(c, now) === "late").length;

  return h(
    "div",
    { class: "team__row" },
    h("span", {}, nurse.name),
    h(
      "span",
      { class: "team__beds" },
      own.map((p) =>
        h(
          "span",
          {
            class: `team__bed${hasLate(caresOf(cares, p.id), now) ? " is-late" : ""}`,
          },
          p.bed,
        ),
      ),
    ),
    h("strong", {}, ownCares.filter((c) => !c.done).length),
    h("strong", { class: late ? "is-late" : "" }, late),
    Button({
      label: "✕ Excluir",
      variant: "ghost",
      onClick: () => openRemoveNurseModal(nurse),
    }),
  ) as HTMLElement;
}

export const TeamPage = (): Node[] => [
  PageHeader(
    "Equipe do plantão",
    `Leitos designados por enfermeiro · ${SHIFT.date}`,
  ),
  h(
    "div",
    {},
    Button({ label: "+ Cadastrar enfermeiro", onClick: openNewNurseModal }),
  ) as HTMLElement,
  h(
    "div",
    { class: "team" },
    h(
      "div",
      { class: "team__row team__row--head" },
      ["Enfermeiro", "Leitos designados", "Pendentes", "Atrasados", "Ação"].map(
        (t) => h("span", {}, t),
      ),
    ),
    getState()
      .users.filter((u) => u.profile === "enfermeiro")
      .map(NurseRow),
  ) as HTMLElement,
];
