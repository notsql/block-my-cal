import { describe, expect, it } from "vitest";

import { compareAvailability } from "@/routes/_auth/events/$eventId/availability/-components/compare-availability";

const range = (from: number, to: number) => ({
  startsAt: new Date(Date.UTC(2027, 0, 9, from)),
  endsAt: new Date(Date.UTC(2027, 0, 9, to)),
});

// 00:00 to 06:00, an hour each.
const cells = [0, 1, 2, 3, 4, 5].map((hour) => range(hour, hour + 1));

describe("compareAvailability", () => {
  it("rates each cell from 0, nobody free, to 5, everybody compared free", () => {
    // One fewer person is free each hour, and nobody in the last.
    const five = [5, 4, 3, 2, 1].map((hours) => [range(0, hours)]);
    const unmarked: never[] = [];
    const unchecked = [range(0, 6)];

    const { everyone, levels } = compareAvailability(
      [...five, unmarked, unchecked],
      cells,
      [true, true, true, true, true, true, false]
    );

    expect(levels).toEqual([5, 4, 3, 2, 1, 0]);
    expect(everyone).toEqual([true, false, false, false, false, false]);
  });

  it("rates every cell 0 when nobody is compared", () => {
    const { levels } = compareAvailability([[range(0, 6)], []], cells, [
      false,
      true,
    ]);

    expect(levels).toEqual([0, 0, 0, 0, 0, 0]);
  });
});
