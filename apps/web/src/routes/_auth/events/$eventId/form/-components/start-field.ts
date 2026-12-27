import type { MouseEvent } from "react";

import { isClickOn } from "./is-click-on";

// Where an editor starts: its title, the text under that, or an option by its place, from 0.
export type StartField = "title" | "subtext" | number;

// The field for what was clicked, which is the title for anything without its own.
export const clickedField = (
  event: MouseEvent,
  subtext: HTMLElement | null,
  options: HTMLElement | null
): StartField => {
  if (isClickOn(event, subtext)) {
    return "subtext";
  }

  const boxes = [...(options?.querySelectorAll("label") ?? [])];
  const index = boxes.findIndex((box) => isClickOn(event, box));

  return index === -1 ? "title" : index;
};
