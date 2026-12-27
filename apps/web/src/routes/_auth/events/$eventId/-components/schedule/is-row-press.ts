import type { MouseEvent } from "react";

const CONTROLS =
  "a, button, input, label, select, textarea, [role=button], [role=checkbox], [role=combobox], [role=switch]";

// Still on the page as a click outside puts them away.
const POPUPS =
  "[data-slot=popover-content], [data-slot=select-content], [data-slot=combobox-content]";

// Whether a click was on the row itself: not on a control in it, nor in a menu, popover or
// dialog opened from it, whose clicks React passes on here too, nor one that puts
// such a popup away, nor the end of selecting text.
export const isRowPress = ({
  currentTarget,
  target,
}: MouseEvent<HTMLElement>): boolean => {
  if (!(target instanceof Element && currentTarget.contains(target))) {
    return false;
  }

  if (target.closest(CONTROLS) !== null) {
    return false;
  }

  if (document.querySelector(POPUPS) !== null) {
    return false;
  }

  return window.getSelection()?.isCollapsed ?? true;
};
