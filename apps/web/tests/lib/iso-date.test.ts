import { describe, expect, it } from "vitest";

import { fromIsoDate, toIsoDate } from "@/lib/iso-date";

describe("iso dates for the date picker", () => {
  it("writes a picked day as YYYY-MM-DD", () => {
    expect(toIsoDate(new Date(2027, 0, 9))).toBe("2027-01-09");
  });

  it("reads YYYY-MM-DD back as that same local day", () => {
    const day = fromIsoDate("2027-01-09");

    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([
      2027, 0, 9,
    ]);
  });
});
