export interface Range {
  endsAt: Date;
  startsAt: Date;
}

const later = (a: Date, b: Date): Date =>
  new Date(Math.max(a.getTime(), b.getTime()));

const earlier = (a: Date, b: Date): Date =>
  new Date(Math.min(a.getTime(), b.getTime()));

// Joins ranges that overlap or touch, in time order.
export const mergeRanges = (ranges: Range[]): Range[] => {
  const sorted = [...ranges].sort(
    (a, b) => a.startsAt.getTime() - b.startsAt.getTime()
  );
  const merged: Range[] = [];

  for (const range of sorted) {
    const last = merged.at(-1);

    if (last && range.startsAt <= last.endsAt) {
      merged[merged.length - 1] = {
        startsAt: last.startsAt,
        endsAt: later(range.endsAt, last.endsAt),
      };
      continue;
    }

    merged.push({ startsAt: range.startsAt, endsAt: range.endsAt });
  }

  return merged;
};

export const addRange = (ranges: Range[], added: Range): Range[] =>
  mergeRanges([...ranges, added]);

export const removeRange = (ranges: Range[], removed: Range): Range[] => {
  const kept: Range[] = [];

  for (const range of mergeRanges(ranges)) {
    if (range.startsAt < removed.startsAt) {
      kept.push({
        startsAt: range.startsAt,
        endsAt: earlier(range.endsAt, removed.startsAt),
      });
    }

    if (range.endsAt > removed.endsAt) {
      kept.push({
        startsAt: later(range.startsAt, removed.endsAt),
        endsAt: range.endsAt,
      });
    }
  }

  return kept;
};

export const isCovered = (ranges: Range[], span: Range): boolean =>
  ranges.some(
    (range) => range.startsAt <= span.startsAt && span.endsAt <= range.endsAt
  );

// Adds every one of `spans`, or removes them all once they are all covered.
export const toggleRanges = (ranges: Range[], spans: Range[]): Range[] => {
  const change = spans.every((span) => isCovered(ranges, span))
    ? removeRange
    : addRange;
  let next = ranges;

  for (const span of spans) {
    next = change(next, span);
  }

  return next;
};

export const sameRanges = (a: Range[], b: Range[]): boolean => {
  const left = mergeRanges(a);
  const right = mergeRanges(b);

  return (
    left.length === right.length &&
    left.every(
      (range, index) =>
        range.startsAt.getTime() === right[index]?.startsAt.getTime() &&
        range.endsAt.getTime() === right[index]?.endsAt.getTime()
    )
  );
};

// The parts of `ranges` that fall inside `within`.
export const intersectRanges = (ranges: Range[], within: Range[]): Range[] => {
  const overlaps: Range[] = [];

  for (const range of mergeRanges(ranges)) {
    for (const limit of mergeRanges(within)) {
      const startsAt = later(range.startsAt, limit.startsAt);
      const endsAt = earlier(range.endsAt, limit.endsAt);

      if (startsAt < endsAt) {
        overlaps.push({ startsAt, endsAt });
      }
    }
  }

  return mergeRanges(overlaps);
};
