import { h } from "../utils/dom.js";
import { getState, setTeamPage } from "../store.js";
import { careState, hasLate, caresOf } from "../utils/care.js";
import { Button } from "../components/button.js";
import { PageHeader } from "../components/pageHeader.js";
import { Pagination, paginate } from "../components/pagination.js";
import {
  openNewNurseModal,
  openRemoveNurseModal,
} from "../modals/nurseModals.js";
import type { EnfermeiroAPI } from "../mappers.js";

function NurseRow(nurse: EnfermeiroAPI): HTMLElement {
  const { patients, cares, now } = getState();
  const own = patients.filter((p) => p.nurse === nurse.nome);
  const ownCares = own.flatMap((p) => caresOf(cares, p.id));
  const late = ownCares.filter((c) => careState(c, now) === "late").length;

  return h(
    "div",
    { class: "team__row" },
    h("span", {}, nurse.nome),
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

function irParaPagina(page: number): void {
  setTeamPage(page);
  document.querySelector(".team")?.scrollIntoView({ block: "start" });
}

export const TeamPage = (): Node[] => {
  const { staff, shift, teamPage } = getState();
  const nurses = staff.filter((e) => e.cargo === "enfermeiro");
  const slice = paginate(nurses, teamPage);

  const nodes: (Node | null)[] = [
    PageHeader(
      "Equipe do plantão",
      `Leitos designados por enfermeiro · ${shift.date}`,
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
        { class: "team-container" },
        h(
          "div",
          { class: "team__row team__row--head" },
          [
            "Enfermeiro",
            "Leitos designados",
            "Pendentes",
            "Atrasados",
            "Ação",
          ].map((t) => h("span", {}, t)),
        ),
        slice.items.length
          ? slice.items.map(NurseRow)
          : h("p", { class: "team__empty" }, "Nenhum enfermeiro cadastrado."),
      ),
    ) as HTMLElement,
    Pagination({ slice, label: "enfermeiros", onChange: irParaPagina }),
  ];

  return nodes.filter((node): node is Node => node !== null);
};
