import { h } from "../utils/dom.js";

export const TagList = (labels: string[]): HTMLDivElement =>
  h(
    "div",
    { class: "tag-list" },
    labels.map((label: string) => h("span", { class: "tag" }, label)),
  ) as HTMLDivElement;
