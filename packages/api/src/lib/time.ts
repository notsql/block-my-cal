interface Span<Instant> {
  endsAt: Instant;
  startsAt: Instant;
}

// Joins ranges that overlap or touch, so each result is one unbroken stretch of time.
export const mergeRanges = <Instant extends Date | number>(
  ranges: Span<Instant>[]
): Span<Instant>[] => {
  const sorted = ranges.toSorted(
    (a, b) => Number(a.startsAt) - Number(b.startsAt)
  );
  const merged: Span<Instant>[] = [];

  for (const range of sorted) {
    const last = merged.at(-1);

    if (last && range.startsAt <= last.endsAt) {
      if (range.endsAt > last.endsAt) {
        last.endsAt = range.endsAt;
      }

      continue;
    }

    merged.push({ startsAt: range.startsAt, endsAt: range.endsAt });
  }

  return merged;
};

// "2027-01-20T18:00" typed in Asia/Singapore → 10:00 UTC. A clock time skipped
// by a clock change moves forward to the next real one (Temporal's default).
export const zonedToInstant = (clockTime: string, timeZone: string): Date =>
  new Date(
    Temporal.PlainDateTime.from(clockTime).toZonedDateTime(timeZone).toInstant()
      .epochMilliseconds
  );
