import type { Range } from "./types";

const MS_PER_MINUTE = 60_000;
const STEP_MINUTES = 5;

// New meetings start on a multiple of this. Every zone's offset is one too, so a multiple
// since the epoch is a multiple on the local clock.
export const START_STEP = STEP_MINUTES * MS_PER_MINUTE;

export const roundUp = (instant: number, step: number): number =>
  Math.ceil(instant / step) * step;

// The time in both lists, each in order and without overlaps.
export const intersect = (a: Range[], b: Range[]): Range[] => {
  const shared: Range[] = [];
  let atA = 0;
  let atB = 0;

  while (atA < a.length && atB < b.length) {
    const left = a[atA] as Range;
    const right = b[atB] as Range;
    const startsAt = Math.max(left.startsAt, right.startsAt);
    const endsAt = Math.min(left.endsAt, right.endsAt);

    if (startsAt < endsAt) {
      shared.push({ startsAt, endsAt });
    }

    if (left.endsAt < right.endsAt) {
      atA += 1;
    } else {
      atB += 1;
    }
  }

  return shared;
};

// What is left of the blocks once the taken times are out of them.
export const subtract = (blocks: Range[], taken: Range[]): Range[] => {
  const inOrder = taken.toSorted((a, b) => a.startsAt - b.startsAt);
  const left: Range[] = [];

  for (const block of blocks) {
    let { startsAt } = block;

    for (const range of inOrder) {
      if (range.startsAt >= block.endsAt) {
        break;
      }

      if (range.endsAt <= startsAt) {
        continue;
      }

      if (range.startsAt > startsAt) {
        left.push({ startsAt, endsAt: range.startsAt });
      }

      startsAt = range.endsAt;
    }

    if (startsAt < block.endsAt) {
      left.push({ startsAt, endsAt: block.endsAt });
    }
  }

  return left;
};

// When a meeting this long could start to lie wholly inside each range: every step from
// startsAt up to, but not including, endsAt.
export const startsInside = (ranges: Range[], length: number): Range[] =>
  ranges
    .map((range) => ({
      startsAt: roundUp(range.startsAt, START_STEP),
      endsAt:
        Math.floor((range.endsAt - length) / START_STEP) * START_STEP +
        START_STEP,
    }))
    .filter(({ startsAt, endsAt }) => startsAt < endsAt);

// The opposite: the time meetings with these starts would cover.
export const timesFrom = (starts: Range[], length: number): Range[] =>
  starts.map(({ startsAt, endsAt }) => ({
    startsAt,
    endsAt: endsAt - START_STEP + length,
  }));
