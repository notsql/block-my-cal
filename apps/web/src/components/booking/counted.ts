const plural = new Intl.PluralRules("en-GB");

// "1 time", "3 times".
export const counted = (count: number, word: string): string =>
  `${count} ${word}${plural.select(count) === "one" ? "" : "s"}`;
