// The viewer's own zone, so guests read times as their clock shows them.
export const localTimeZone = (): string =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;
