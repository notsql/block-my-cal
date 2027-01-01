// Whole class names, so Tailwind finds them.
const PERSON_COLOURS = [
  "bg-person-1",
  "bg-person-2",
  "bg-person-3",
  "bg-person-4",
  "bg-person-5",
  "bg-person-6",
  "bg-person-7",
  "bg-person-8",
];

// A checkbox outlined in the colour, and filled with it when checked.
const PERSON_CHECKBOX_COLOURS = [
  "border-person-1 data-checked:border-person-1 data-checked:bg-person-1 dark:data-checked:bg-person-1",
  "border-person-2 data-checked:border-person-2 data-checked:bg-person-2 dark:data-checked:bg-person-2",
  "border-person-3 data-checked:border-person-3 data-checked:bg-person-3 dark:data-checked:bg-person-3",
  "border-person-4 data-checked:border-person-4 data-checked:bg-person-4 dark:data-checked:bg-person-4",
  "border-person-5 data-checked:border-person-5 data-checked:bg-person-5 dark:data-checked:bg-person-5",
  "border-person-6 data-checked:border-person-6 data-checked:bg-person-6 dark:data-checked:bg-person-6",
  "border-person-7 data-checked:border-person-7 data-checked:bg-person-7 dark:data-checked:bg-person-7",
  "border-person-8 data-checked:border-person-8 data-checked:bg-person-8 dark:data-checked:bg-person-8",
];

// By place in the list, starting again after the last colour.
export const personColour = (index: number): string | undefined =>
  PERSON_COLOURS[index % PERSON_COLOURS.length];

export const personCheckboxColour = (index: number): string | undefined =>
  PERSON_CHECKBOX_COLOURS[index % PERSON_CHECKBOX_COLOURS.length];
