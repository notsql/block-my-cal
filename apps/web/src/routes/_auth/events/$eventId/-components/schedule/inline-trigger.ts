// An interviewer as a rounded tag in their team's tint, with the dropdown arrow (the
// trigger's last child) outside it, shown only while the seat is hovered, focused or open
// so a panel of several seats is not a row of arrows. The tag is the select's value; its
// dot sits over the tag's start.
export const TAG_TRIGGER =
  "h-7 min-w-0 gap-1 border-transparent bg-transparent p-0 pr-1 font-normal shadow-none hover:bg-transparent dark:bg-transparent dark:hover:bg-transparent *:last:opacity-0 group-hover/cell:*:last:opacity-100 focus-visible:*:last:opacity-100 data-popup-open:*:last:opacity-100";

export const TAG_VALUE = "h-7 max-w-44 rounded-full pr-2.5 pl-7";

// An empty seat: a blank dotted tag the width of a short name.
export const EMPTY_TAG =
  "inline-flex h-7 w-20 rounded-full border border-dashed border-foreground/30";

// A room: plain text.
export const PLAIN =
  "group/cell -mx-1 inline-flex h-7 max-w-full items-center gap-0.5";

export const CHIP_TRIGGER =
  "h-7 min-w-0 gap-1 border-transparent bg-transparent px-1 font-normal shadow-none dark:bg-transparent";
