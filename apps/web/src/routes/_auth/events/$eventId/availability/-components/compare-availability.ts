import type { Range } from "@/components/timetable/ranges";
import { isCovered } from "@/components/timetable/ranges";

export interface Comparison {
  // For each cell, whether everyone checked who has marked times is free for all of it.
  everyone: boolean[];
  // For each person, whether they are checked and free for all of each cell.
  people: boolean[][];
}

// `blocks` holds each person's saved times, on any day, and `checked` whether they are
// being compared, in the same order. Someone who has marked none is left
// out of `everyone`: they have yet to say, which is not the same as being busy.
export const compareAvailability = (
  blocks: Range[][],
  cells: Range[],
  checked: boolean[]
): Comparison => {
  const people = blocks.map((saved, index) =>
    cells.map((cell) => checked[index] === true && isCovered(saved, cell))
  );
  const marked = people.filter(
    (_, index) => checked[index] === true && blocks[index]?.length !== 0
  );

  return {
    everyone: cells.map(
      (_, index) => marked.length > 0 && marked.every((free) => free[index])
    ),
    people,
  };
};
