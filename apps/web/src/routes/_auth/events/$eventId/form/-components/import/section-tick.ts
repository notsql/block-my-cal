const plural = new Intl.PluralRules("en-GB");

// A dash in place of the tick while only some of a section's questions are ticked.
export const MIXED_CLASS =
  "data-indeterminate:border-primary data-indeterminate:bg-primary data-indeterminate:before:bg-primary-foreground data-indeterminate:before:absolute data-indeterminate:before:h-0.5 data-indeterminate:before:w-2 data-indeterminate:before:rounded-full data-indeterminate:**:hidden";

export const questionCount = (ticked: number, total: number): string =>
  `${ticked} of ${total} ${plural.select(total) === "one" ? "question" : "questions"}`;
