const plural = new Intl.PluralRules("en-GB");

export const guestCount = (count: number): string =>
  plural.select(count) === "one" ? "1 guest" : `${count} guests`;
