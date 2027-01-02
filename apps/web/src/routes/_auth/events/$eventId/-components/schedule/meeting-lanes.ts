export interface Lane {
  lane: number;
  lanes: number;
}

// Which lane each span takes, so those that overlap stand side by side. `spans` come earliest
// first. A chain of overlaps shares one number of lanes, and a lane is used again once free.
export const laneSpans = (spans: { end: number; start: number }[]): Lane[] => {
  const placed: { ends: number[]; lane: number }[] = [];
  // When each lane of the current chain is next free.
  let ends: number[] = [];

  for (const { end, start } of spans) {
    if (ends.every((busyUntil) => busyUntil <= start)) {
      ends = [];
    }

    const free = ends.findIndex((busyUntil) => busyUntil <= start);
    const lane = free === -1 ? ends.length : free;

    ends[lane] = end;
    placed.push({ ends, lane });
  }

  // Counted last, as a later overlap can add a lane to the whole chain.
  return placed.map((span) => ({ lane: span.lane, lanes: span.ends.length }));
};
