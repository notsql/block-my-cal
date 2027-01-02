import type { Range } from "./ranges";
import { intersectRanges, isCovered, mergeRanges } from "./ranges";

const MS_PER_MINUTE = 60_000;

const overlaps = (a: Range, b: Range): boolean =>
  a.startsAt < b.endsAt && b.startsAt < a.endsAt;

// From when a day's first cell starts to when its last one ends.
export const shownSpan = (daySpans: Range[]): Range[] => {
  const [first] = daySpans;
  const last = daySpans.at(-1);

  return first === undefined || last === undefined
    ? []
    : [{ startsAt: first.startsAt, endsAt: last.endsAt }];
};

// The time in each cell that can be marked, by day and then by row: what is on offer, or all of
// it when nothing is said to be.
export const cellParts = (
  spans: Range[][],
  offered: Range[] | undefined
): Range[][][] =>
  spans.map((daySpans) => {
    if (offered === undefined) {
      return daySpans.map((span) => [span]);
    }

    const offeredToday = intersectRanges(offered, shownSpan(daySpans));

    return daySpans.map((span) => intersectRanges([span], offeredToday));
  });

export const isAllMarked = (marks: Range[], parts: Range[]): boolean =>
  parts.length > 0 && parts.every((part) => isCovered(marks, part));

// The unbroken marks that reach into `span`.
export const marksAround = (marks: Range[], span: Range): Range[] =>
  marks.filter((mark) => overlaps(mark, span));

// What a finger's tap on a cell marks: its own time and, given an interview's length, as much from
// its start, or from earlier where the stretch it is in ends too soon.
export const tappedRanges = ({
  interviewMinutes,
  parts,
  span,
  stretches,
}: {
  interviewMinutes: number | undefined;
  parts: Range[];
  span: Range;
  stretches: Range[];
}): Range[] => {
  const length = (interviewMinutes ?? 0) * MS_PER_MINUTE;
  const within = mergeRanges(stretches).filter((range) =>
    overlaps(range, span)
  );
  const [first] = within;
  const stretch =
    within.find(
      ({ endsAt, startsAt }) => endsAt.getTime() - startsAt.getTime() >= length
    ) ?? first;

  if (length === 0 || stretch === undefined) {
    return parts;
  }

  const opens = stretch.startsAt.getTime();
  const closes = stretch.endsAt.getTime();
  const wanted = Math.max(span.startsAt.getTime(), opens);
  const start = Math.max(Math.min(wanted, closes - length), opens);

  return [
    ...parts,
    {
      startsAt: new Date(start),
      endsAt: new Date(Math.min(start + length, closes)),
    },
  ];
};
