import { h } from "../utils/dom.js";

export const DoseTime = (time: string, isNext: boolean) =>
  h(
    "span",
    { class: `dose${isNext ? " dose--next" : ""}` },
    time,
  ) as HTMLSpanElement;
