import type { Range } from "@/components/timetable/ranges";
import { isCovered } from "@/components/timetable/ranges";

export interface Comparison {
  // For each cell, whether everyone who has marked times is free for all of it.
  everyone: boolean[];
  markedCount: number;
  // For each person, whether they are free in each cell; null if they have marked no times.
  people: (boolean[] | null)[];
}

// `blocks` holds each person's saved times, on any day. Someone who has marked none is left
// out of `everyone`: they have yet to say, which is not the same as being busy.
export const compareAvailability = (
  blocks: Range[][],
  cells: Range[]
): Comparison => {
  const people = blocks.map((saved) =>
    saved.length === 0 ? null : cells.map((cell) => isCovered(saved, cell))
  );
  const marked = people.filter((free) => free !== null);

  return {
    everyone: cells.map(
      (_, index) => marked.length > 0 && marked.every((free) => free[index])
    ),
    markedCount: marked.length,
    people,
  };
};
