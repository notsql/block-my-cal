export interface TimeRange {
  endsAt: Date;
  startsAt: Date;
}

// Joins ranges that overlap or touch, so each result is one unbroken stretch of time.
export const mergeRanges = (ranges: TimeRange[]): TimeRange[] => {
  const sorted = [...ranges].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime()
  );
  const merged: TimeRange[] = [];

  for (const range of sorted) {
    const last = merged.at(-1);

    if (last && range.startsAt.getTime() <= last.endsAt.getTime()) {
      if (range.endsAt.getTime() > last.endsAt.getTime()) {
        last.endsAt = range.endsAt;
      }

      continue;
    }

    merged.push({ startsAt: range.startsAt, endsAt: range.endsAt });
  }

  return merged;
};
