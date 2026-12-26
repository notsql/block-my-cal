// What made an editor save, which decides where focus goes.
export const SaveCause = {
  // Enter, or the button that adds a new one.
  Enter: "enter",
  // Another editor was chosen.
  Choice: "choice",
  // A click on nothing in particular.
  ClickAway: "click-away",
  // The person went to something else, which keeps focus.
  MovedOn: "moved-on",
} as const;
export type SaveCause = (typeof SaveCause)[keyof typeof SaveCause];

// Whether focus goes back to the button that opens what was saved.
export const returnsFocus = (cause: SaveCause): boolean =>
  cause === SaveCause.Enter || cause === SaveCause.Choice;
