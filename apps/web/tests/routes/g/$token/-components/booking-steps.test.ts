import { DEFAULT_PREFERENCES } from "@bmc/models/user";
import { describe, expect, it } from "vitest";

import { createFormat } from "@/lib/format";
import {
  canChangeTimes,
  whatHappensNext,
} from "@/routes/g/$token/-components/booking-steps";

import { publicEventFixture } from "../../../../components/booking/public-event-fixture";

const PAST = new Date("2020-01-08T10:05:00Z");
const FUTURE = new Date("2099-01-08T10:05:00Z");

describe.each(["immediate", "bulk"] as const)("in %s mode", (mode) => {
  describe("whatHappensNext", () => {
    it.each([
      ["no deadline", null],
      ["a deadline to come", FUTURE],
      ["a deadline that has passed", PAST],
    ])("says the organiser confirms, with %s", (_case, bulkDeadline) => {
      expect(
        whatHappensNext(
          publicEventFixture({ bulkDeadline, mode }),
          createFormat(DEFAULT_PREFERENCES)
        )
      ).toBe(
        "The organiser confirms your meeting, and we email you when they do."
      );
    });
  });

  describe("canChangeTimes", () => {
    it.each([
      ["submitted", false],
      ["drafted", false],
      ["invited", true],
      ["unassigned", true],
    ] as const)(
      "keeps a booking as it is when changes are off (%s: %s)",
      (status, expected) => {
        expect(
          canChangeTimes(
            status,
            publicEventFixture({ allowChanges: false, mode })
          )
        ).toBe(expected);
      }
    );

    const BOOKED = ["submitted", "drafted", "unassigned"] as const;

    it.each(["invited", ...BOOKED] as const)(
      "is until the deadline for a guest who is %s",
      (status) => {
        const can = (bulkDeadline: Date | null) =>
          canChangeTimes(status, publicEventFixture({ bulkDeadline, mode }));

        expect(can(null)).toBe(true);
        expect(can(FUTURE)).toBe(true);
        expect(can(PAST)).toBe(false);
      }
    );

    it.each([
      ...BOOKED.map((status) => [status, true] as const),
      ["invited", false],
      ["sent", false],
      ["accepted", false],
      ["cancelled", false],
    ] as const)(
      "is after the deadline, when that is allowed, only once booked (%s: %s)",
      (status, expected) => {
        const can = (overrides: Parameters<typeof publicEventFixture>[0]) =>
          canChangeTimes(
            status,
            publicEventFixture({ bulkDeadline: PAST, mode, ...overrides })
          );

        expect(can({ allowLateChanges: true })).toBe(expected);
        expect(can({ allowLateChanges: false })).toBe(false);
        // An older API does not send it.
        expect(can({})).toBe(false);
        expect(can({ allowLateChanges: true, status: "closed" })).toBe(false);
      }
    );
  });
});
